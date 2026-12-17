import { prisma } from "@/lib/db";
import { recordAuditEvent } from "@/lib/audit";
import { canApproveRequest } from "@/lib/auth/rbac";
import type { SessionPayload } from "@/lib/auth/session";
import { HttpError } from "@/lib/api/response";
import { executeScimOperation } from "@/lib/scim/connector";
import { createNotification } from "@/lib/notifications/service";
import type {
  AccessGrant,
  ConnectedApp,
  Entitlement,
} from "@prisma/client";

async function ensureActiveGrant(params: {
  employeeId: string;
  entitlement: Entitlement;
  source: "ROLE_POLICY" | "DIRECT_REQUEST" | "MOVER_TRANSITION";
  grantedById?: string | null;
  workflowInstanceId: string;
}): Promise<AccessGrant> {
  // Duplicate provisioning prevention: check existing ACTIVE grant
  const existing = await prisma.accessGrant.findFirst({
    where: {
      employeeId: params.employeeId,
      entitlementId: params.entitlement.id,
      status: "ACTIVE",
    },
  });
  if (existing) {
    return existing;
  }

  const expiresAt = params.entitlement.defaultExpiryDays
    ? new Date(Date.now() + params.entitlement.defaultExpiryDays * 86400_000)
    : null;

  return prisma.accessGrant.create({
    data: {
      employeeId: params.employeeId,
      entitlementId: params.entitlement.id,
      source: params.source,
      status: "ACTIVE",
      grantedById: params.grantedById ?? null,
      workflowInstanceId: params.workflowInstanceId,
      grantedAt: new Date(),
      expiresAt,
    },
  });
}

async function computeDesiredEntitlementsForEmployee(
  employeeId: string,
  overrideRoleId?: string | null
): Promise<Array<Entitlement & { app: ConnectedApp }>> {
  if (overrideRoleId) {
    const roleEnts = await prisma.roleEntitlement.findMany({
      where: { roleId: overrideRoleId },
      include: { entitlement: { include: { app: true } } },
    });
    return roleEnts.map((re) => re.entitlement);
  }

  const emp = await prisma.employee.findUnique({
    where: { id: employeeId },
    include: {
      desiredRoles: {
        include: {
          role: {
            include: {
              roleEntitlements: {
                include: { entitlement: { include: { app: true } } },
              },
            },
          },
        },
      },
      position: {
        include: {
          defaultRole: {
            include: {
              roleEntitlements: {
                include: { entitlement: { include: { app: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!emp) {
    throw new HttpError("Employee not found", 404);
  }

  const map = new Map<string, Entitlement & { app: ConnectedApp }>();
  if (emp.desiredRoles.length > 0) {
    for (const er of emp.desiredRoles) {
      for (const re of er.role.roleEntitlements) {
        map.set(re.entitlementId, re.entitlement);
      }
    }
  } else if (emp.position.defaultRole) {
    for (const re of emp.position.defaultRole.roleEntitlements) {
      map.set(re.entitlementId, re.entitlement);
    }
  }

  return Array.from(map.values());
}

async function syncEmployeeScimProvisioning(params: {
  employeeId: string;
  workflowId: string;
  entitlements: Array<Entitlement & { app: ConnectedApp }>;
  attempt?: number;
}): Promise<{ ok: boolean; errors: string[]; syncedApps: string[] }> {
  const employee = await prisma.employee.findUnique({
    where: { id: params.employeeId },
  });
  if (!employee) {
    return { ok: false, errors: ["Employee not found"], syncedApps: [] };
  }

  // Group entitlements by connected app
  const byApp = new Map<
    string,
    { app: ConnectedApp; groups: string[] }
  >();
  for (const ent of params.entitlements) {
    const entry = byApp.get(ent.appId) ?? { app: ent.app, groups: [] };
    entry.groups.push(ent.scimGroupName || ent.code);
    byApp.set(ent.appId, entry);
  }

  const errors: string[] = [];
  const syncedApps: string[] = [];

  for (const { app, groups } of byApp.values()) {
    const existingAccount = await prisma.connectedAppAccount.findFirst({
      where: { appId: app.id, employeeId: employee.id },
    });

    const res = await executeScimOperation({
      app,
      operation: existingAccount ? "UPDATE_GROUPS" : "CREATE_USER",
      employee,
      workflowId: params.workflowId,
      groups,
      attempt: params.attempt ?? 1,
      idempotencyKey: `${params.workflowId}-${app.slug}-prov-${params.attempt ?? 1}`,
    });

    if (res.success) {
      syncedApps.push(app.slug);
    } else {
      errors.push(`${app.name}: ${res.errorMessage || "SCIM failure"}`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    syncedApps,
  };
}

export async function initiateJoinerWorkflow(params: {
  employeeId: string;
  roleId?: string | null;
  actor: { userId: string; email: string };
  idempotencyKey?: string;
}) {
  const idemKey =
    params.idempotencyKey || `joiner-${params.employeeId}`;

  // Idempotency guard
  const existing = await prisma.workflowInstance.findUnique({
    where: { idempotencyKey: idemKey },
    include: { steps: true, approvals: true },
  });
  if (existing) {
    return { workflow: existing, deduplicated: true };
  }

  const employee = await prisma.employee.findUnique({
    where: { id: params.employeeId },
    include: { department: true, position: true },
  });
  if (!employee) {
    throw new HttpError("Employee not found", 404);
  }

  const targetRoleId = params.roleId ?? employee.position.defaultRoleId;
  if (targetRoleId) {
    await prisma.employeeRole.upsert({
      where: {
        employeeId_roleId: {
          employeeId: employee.id,
          roleId: targetRoleId,
        },
      },
      update: { isPrimary: true },
      create: {
        employeeId: employee.id,
        roleId: targetRoleId,
        isPrimary: true,
      },
    });
  }

  const desired = await computeDesiredEntitlementsForEmployee(
    employee.id,
    targetRoleId
  );
  const sensitiveNeedingApproval = desired.filter((e) => e.requiresApproval);

  const deadlineAt = new Date(Date.now() + 48 * 3600_000);
  const workflow = await prisma.workflowInstance.create({
    data: {
      idempotencyKey: idemKey,
      type: "JOINER",
      status: sensitiveNeedingApproval.length > 0 ? "AWAITING_APPROVAL" : "IN_PROGRESS",
      employeeId: employee.id,
      initiatedById: params.actor.userId,
      targetDepartmentId: employee.departmentId,
      targetPositionId: employee.positionId,
      summary: `Joiner onboarding for ${employee.firstName} ${employee.lastName} (${employee.position.title})`,
      deadlineAt,
      metadata: {
        roleId: targetRoleId,
        desiredEntitlementCodes: desired.map((d) => d.code),
        requiresApprovalCodes: sensitiveNeedingApproval.map((d) => d.code),
      },
    },
  });

  await prisma.workflowStep.create({
    data: {
      workflowId: workflow.id,
      stepOrder: 1,
      name: "Calculate Required Role & Department Permissions",
      stepType: "COMPUTE_ACCESS",
      status: "COMPLETED",
      startedAt: new Date(),
      completedAt: new Date(),
      result: {
        entitlements: desired.map((d) => d.code),
        requiresApproval: sensitiveNeedingApproval.map((d) => d.code),
      },
    },
  });

  const approvalStep = await prisma.workflowStep.create({
    data: {
      workflowId: workflow.id,
      stepOrder: 2,
      name: "Sensitive Access Approval Gate",
      stepType: "APPROVAL",
      status:
        sensitiveNeedingApproval.length > 0 ? "AWAITING_APPROVAL" : "SKIPPED",
      startedAt: new Date(),
      completedAt:
        sensitiveNeedingApproval.length > 0 ? null : new Date(),
    },
  });

  await prisma.workflowStep.createMany({
    data: [
      {
        workflowId: workflow.id,
        stepOrder: 3,
        name: "Provision Grants & SCIM Accounts",
        stepType: "PROVISION",
        status: "PENDING",
      },
      {
        workflowId: workflow.id,
        stepOrder: 4,
        name: "Verify Desired vs Actual Access & Close",
        stepType: "VERIFY",
        status: "PENDING",
      },
    ],
  });

  await recordAuditEvent({
    actorUserId: params.actor.userId,
    actorEmail: params.actor.email,
    action: "WORKFLOW_JOINER_INITIATED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: employee.id,
    details: {
      desiredCount: desired.length,
      requiresApprovalCount: sensitiveNeedingApproval.length,
    },
  });

  if (sensitiveNeedingApproval.length > 0) {
    for (const ent of sensitiveNeedingApproval) {
      await prisma.approval.create({
        data: {
          workflowId: workflow.id,
          stepId: approvalStep.id,
          requesterId: params.actor.userId,
          subjectEmployeeId: employee.id,
          requiredRole:
            ent.sensitivity === "CRITICAL" || ent.sensitivity === "HIGH"
              ? "SECURITY_ANALYST"
              : "MANAGER",
          entitlementId: ent.id,
          title: `Approve ${ent.name} for ${employee.firstName} ${employee.lastName}`,
          description: `Joiner workflow requests ${ent.sensitivity} entitlement ${ent.code} (${ent.app.name}).`,
          status: "PENDING",
          deadlineAt: new Date(Date.now() + 24 * 3600_000),
        },
      });
    }

    await createNotification({
      recipientEmail: "security@provisio.io",
      title: `Approval Required: Joiner ${employee.firstName} ${employee.lastName}`,
      message: `${sensitiveNeedingApproval.length} sensitive entitlement(s) require approval before onboarding provisioning completes.`,
      type: "APPROVAL",
      metadata: { workflowId: workflow.id },
    });

    const full = await prisma.workflowInstance.findUnique({
      where: { id: workflow.id },
      include: { steps: true, approvals: true },
    });
    return { workflow: full!, deduplicated: false };
  }

  const completed = await executeJoinerProvisioning(
    workflow.id,
    params.actor
  );
  return { workflow: completed, deduplicated: false };
}

export async function executeJoinerProvisioning(
  workflowId: string,
  actor: { userId?: string | null; email: string }
) {
  const workflow = await prisma.workflowInstance.findUnique({
    where: { id: workflowId },
    include: { employee: true, steps: { orderBy: { stepOrder: "asc" } } },
  });
  if (!workflow) throw new HttpError("Workflow not found", 404);

  await prisma.workflowInstance.update({
    where: { id: workflowId },
    data: { status: "PROVISIONING" },
  });

  const meta = (workflow.metadata ?? {}) as { roleId?: string | null };
  const desired = await computeDesiredEntitlementsForEmployee(
    workflow.employeeId,
    meta.roleId
  );

  const provStep = workflow.steps.find((s) => s.stepType === "PROVISION");
  if (provStep) {
    await prisma.workflowStep.update({
      where: { id: provStep.id },
      data: { status: "IN_PROGRESS", startedAt: new Date() },
    });
  }

  for (const ent of desired) {
    await ensureActiveGrant({
      employeeId: workflow.employeeId,
      entitlement: ent,
      source: "ROLE_POLICY",
      grantedById: actor.userId ?? workflow.initiatedById,
      workflowInstanceId: workflow.id,
    });
  }

  const scimResult = await syncEmployeeScimProvisioning({
    employeeId: workflow.employeeId,
    workflowId: workflow.id,
    entitlements: desired,
    attempt: workflow.retryCount + 1,
  });

  if (!scimResult.ok) {
    if (provStep) {
      await prisma.workflowStep.update({
        where: { id: provStep.id },
        data: {
          status: "FAILED",
          errorMessage: scimResult.errors.join("; "),
          retryCount: { increment: 1 },
        },
      });
    }
    const failed = await prisma.workflowInstance.update({
      where: { id: workflow.id },
      data: {
        status: "FAILED",
        errorMessage: scimResult.errors.join("; "),
      },
      include: { steps: true, approvals: true },
    });

    await recordAuditEvent({
      actorUserId: actor.userId,
      actorEmail: actor.email,
      action: "WORKFLOW_PROVISIONING_FAILED",
      entityType: "WorkflowInstance",
      entityId: workflow.id,
      employeeId: workflow.employeeId,
      severity: "WARNING",
      details: { errors: scimResult.errors },
    });
    return failed;
  }

  if (provStep) {
    await prisma.workflowStep.update({
      where: { id: provStep.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        result: { syncedApps: scimResult.syncedApps },
      },
    });
  }

  // Verify step
  await prisma.workflowInstance.update({
    where: { id: workflowId },
    data: { status: "VERIFYING" },
  });

  const verifyStep = workflow.steps.find((s) => s.stepType === "VERIFY");
  const activeGrantsCount = await prisma.accessGrant.count({
    where: { employeeId: workflow.employeeId, status: "ACTIVE" },
  });

  if (verifyStep) {
    await prisma.workflowStep.update({
      where: { id: verifyStep.id },
      data: {
        status: "COMPLETED",
        startedAt: new Date(),
        completedAt: new Date(),
        result: { verifiedGrants: activeGrantsCount, syncedApps: scimResult.syncedApps },
      },
    });
  }

  await prisma.employee.update({
    where: { id: workflow.employeeId },
    data: { status: "ACTIVE" },
  });

  const completed = await prisma.workflowInstance.update({
    where: { id: workflow.id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      errorMessage: null,
      auditEvidence: {
        verifiedAt: new Date().toISOString(),
        provisionedEntitlements: desired.map((d) => d.code),
        syncedApps: scimResult.syncedApps,
        activeGrantsCount,
      },
    },
    include: { steps: true, approvals: true },
  });

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmail: actor.email,
    action: "WORKFLOW_JOINER_COMPLETED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: workflow.employeeId,
    details: {
      syncedApps: scimResult.syncedApps,
      activeGrantsCount,
    },
  });

  return completed;
}

export async function initiateMoverWorkflow(params: {
  employeeId: string;
  targetDepartmentId: string;
  targetPositionId: string;
  targetRoleId?: string | null;
  actor: { userId: string; email: string };
  idempotencyKey?: string;
}) {
  const idemKey =
    params.idempotencyKey ||
    `mover-${params.employeeId}-${params.targetDepartmentId}-${params.targetPositionId}`;

  const existing = await prisma.workflowInstance.findUnique({
    where: { idempotencyKey: idemKey },
    include: { steps: true, approvals: true },
  });
  if (existing) {
    return { workflow: existing, deduplicated: true };
  }

  const [employee, targetDept, targetPos] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: params.employeeId },
      include: { department: true, position: true },
    }),
    prisma.department.findUnique({ where: { id: params.targetDepartmentId } }),
    prisma.position.findUnique({ where: { id: params.targetPositionId } }),
  ]);

  if (!employee) throw new HttpError("Employee not found", 404);
  if (!targetDept || !targetPos) {
    throw new HttpError("Target department or position not found", 404);
  }

  const resolvedRoleId = params.targetRoleId ?? targetPos.defaultRoleId;
  if (!resolvedRoleId) {
    throw new HttpError("Target position has no default role configured", 400);
  }

  const newDesired = await computeDesiredEntitlementsForEmployee(
    employee.id,
    resolvedRoleId
  );
  const newDesiredIds = new Set(newDesired.map((e) => e.id));

  const currentGrants = await prisma.accessGrant.findMany({
    where: { employeeId: employee.id, status: "ACTIVE" },
    include: { entitlement: { include: { app: true } } },
  });
  const currentIds = new Set(currentGrants.map((g) => g.entitlementId));

  const toAdd = newDesired.filter((e) => !currentIds.has(e.id));
  const toRemove = currentGrants.filter((g) => !newDesiredIds.has(g.entitlementId));

  // Schedule removal of old permissions so they are never retained indefinitely
  const scheduledRevokeAt = new Date(Date.now() + 24 * 3600_000);
  for (const oldGrant of toRemove) {
    await prisma.accessGrant.update({
      where: { id: oldGrant.id },
      data: {
        status: "PENDING_REVOCATION",
        scheduledRevokeAt,
      },
    });
  }

  await prisma.employee.update({
    where: { id: employee.id },
    data: { status: "TRANSFERRING" },
  });

  const sensitiveAdditions = toAdd.filter(
    (e) =>
      e.requiresApproval ||
      e.sensitivity === "HIGH" ||
      e.sensitivity === "CRITICAL"
  );

  const workflow = await prisma.workflowInstance.create({
    data: {
      idempotencyKey: idemKey,
      type: "MOVER",
      status: sensitiveAdditions.length > 0 ? "AWAITING_APPROVAL" : "IN_PROGRESS",
      employeeId: employee.id,
      initiatedById: params.actor.userId,
      targetDepartmentId: targetDept.id,
      targetPositionId: targetPos.id,
      summary: `Mover transition for ${employee.firstName} ${employee.lastName}: ${employee.department.name} (${employee.position.title}) -> ${targetDept.name} (${targetPos.title})`,
      deadlineAt: new Date(Date.now() + 48 * 3600_000),
      metadata: {
        fromDepartment: employee.department.name,
        fromPosition: employee.position.title,
        toDepartment: targetDept.name,
        toPosition: targetPos.title,
        targetRoleId: resolvedRoleId,
        toGrantCodes: toAdd.map((e) => e.code),
        toRevokeCodes: toRemove.map((g) => g.entitlement.code),
      },
    },
  });

  await prisma.workflowStep.create({
    data: {
      workflowId: workflow.id,
      stepOrder: 1,
      name: "Compute Access Delta & Schedule Old Permission Removal",
      stepType: "COMPUTE_DELTA",
      status: "COMPLETED",
      startedAt: new Date(),
      completedAt: new Date(),
      result: {
        toGrant: toAdd.map((e) => e.code),
        scheduledRevoke: toRemove.map((g) => g.entitlement.code),
      },
    },
  });

  const approvalStep = await prisma.workflowStep.create({
    data: {
      workflowId: workflow.id,
      stepOrder: 2,
      name: "Approve Sensitive Transfer Permissions",
      stepType: "APPROVAL",
      status: sensitiveAdditions.length > 0 ? "AWAITING_APPROVAL" : "SKIPPED",
      startedAt: new Date(),
      completedAt: sensitiveAdditions.length > 0 ? null : new Date(),
    },
  });

  await prisma.workflowStep.createMany({
    data: [
      {
        workflowId: workflow.id,
        stepOrder: 3,
        name: "Grant New Access & Revoke Old Permissions",
        stepType: "PROVISION",
        status: "PENDING",
      },
      {
        workflowId: workflow.id,
        stepOrder: 4,
        name: "Verify Transition & Record Audit Evidence",
        stepType: "VERIFY",
        status: "PENDING",
      },
    ],
  });

  await recordAuditEvent({
    actorUserId: params.actor.userId,
    actorEmail: params.actor.email,
    action: "WORKFLOW_MOVER_INITIATED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: employee.id,
    details: {
      fromDepartment: employee.department.name,
      toDepartment: targetDept.name,
      toGrant: toAdd.map((e) => e.code),
      toRevoke: toRemove.map((g) => g.entitlement.code),
    },
  });

  if (sensitiveAdditions.length > 0) {
    for (const ent of sensitiveAdditions) {
      await prisma.approval.create({
        data: {
          workflowId: workflow.id,
          stepId: approvalStep.id,
          requesterId: params.actor.userId,
          subjectEmployeeId: employee.id,
          requiredRole:
            ent.sensitivity === "CRITICAL" ? "SECURITY_ANALYST" : "MANAGER",
          entitlementId: ent.id,
          title: `Approve ${ent.name} for transfer of ${employee.firstName} ${employee.lastName}`,
          description: `Department transfer to ${targetDept.name} requires ${ent.sensitivity} entitlement ${ent.code}.`,
          status: "PENDING",
          deadlineAt: new Date(Date.now() + 24 * 3600_000),
        },
      });
    }

    const full = await prisma.workflowInstance.findUnique({
      where: { id: workflow.id },
      include: { steps: true, approvals: true },
    });
    return { workflow: full!, deduplicated: false };
  }

  const completed = await executeMoverProvisioning(workflow.id, params.actor);
  return { workflow: completed, deduplicated: false };
}

export async function executeMoverProvisioning(
  workflowId: string,
  actor: { userId?: string | null; email: string }
) {
  const workflow = await prisma.workflowInstance.findUnique({
    where: { id: workflowId },
    include: { employee: true, steps: { orderBy: { stepOrder: "asc" } } },
  });
  if (!workflow) throw new HttpError("Workflow not found", 404);

  const meta = (workflow.metadata ?? {}) as {
    targetRoleId?: string;
    fromDepartment?: string;
    toDepartment?: string;
  };

  await prisma.workflowInstance.update({
    where: { id: workflowId },
    data: { status: "PROVISIONING" },
  });

  const provStep = workflow.steps.find((s) => s.stepType === "PROVISION");
  if (provStep) {
    await prisma.workflowStep.update({
      where: { id: provStep.id },
      data: { status: "IN_PROGRESS", startedAt: new Date() },
    });
  }

  // Replace EmployeeRole with target role
  if (meta.targetRoleId) {
    await prisma.employeeRole.deleteMany({
      where: { employeeId: workflow.employeeId },
    });
    await prisma.employeeRole.create({
      data: {
        employeeId: workflow.employeeId,
        roleId: meta.targetRoleId,
        isPrimary: true,
      },
    });
  }

  const newDesired = await computeDesiredEntitlementsForEmployee(
    workflow.employeeId,
    meta.targetRoleId
  );

  // Grant new desired permissions
  for (const ent of newDesired) {
    await ensureActiveGrant({
      employeeId: workflow.employeeId,
      entitlement: ent,
      source: "MOVER_TRANSITION",
      grantedById: actor.userId ?? workflow.initiatedById,
      workflowInstanceId: workflow.id,
    });
  }

  // Enforce removal of old permissions marked PENDING_REVOCATION
  const revokedRes = await prisma.accessGrant.updateMany({
    where: {
      employeeId: workflow.employeeId,
      status: "PENDING_REVOCATION",
    },
    data: {
      status: "REVOKED",
      revokedAt: new Date(),
      revokedReason: "Mover transition old permission cleanup",
    },
  });

  const scimResult = await syncEmployeeScimProvisioning({
    employeeId: workflow.employeeId,
    workflowId: workflow.id,
    entitlements: newDesired,
    attempt: workflow.retryCount + 1,
  });

  if (!scimResult.ok) {
    if (provStep) {
      await prisma.workflowStep.update({
        where: { id: provStep.id },
        data: {
          status: "FAILED",
          errorMessage: scimResult.errors.join("; "),
          retryCount: { increment: 1 },
        },
      });
    }
    return prisma.workflowInstance.update({
      where: { id: workflow.id },
      data: {
        status: "FAILED",
        errorMessage: scimResult.errors.join("; "),
      },
      include: { steps: true, approvals: true },
    });
  }

  if (provStep) {
    await prisma.workflowStep.update({
      where: { id: provStep.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        result: {
          revokedOldCount: revokedRes.count,
          syncedApps: scimResult.syncedApps,
        },
      },
    });
  }

  // Update employee department & position
  await prisma.employee.update({
    where: { id: workflow.employeeId },
    data: {
      departmentId: workflow.targetDepartmentId ?? workflow.employee.departmentId,
      positionId: workflow.targetPositionId ?? workflow.employee.positionId,
      status: "ACTIVE",
    },
  });

  const verifyStep = workflow.steps.find((s) => s.stepType === "VERIFY");
  if (verifyStep) {
    await prisma.workflowStep.update({
      where: { id: verifyStep.id },
      data: {
        status: "COMPLETED",
        startedAt: new Date(),
        completedAt: new Date(),
        result: { pendingRevocationRemaining: 0 },
      },
    });
  }

  const completed = await prisma.workflowInstance.update({
    where: { id: workflow.id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      errorMessage: null,
      auditEvidence: {
        transition: `${meta.fromDepartment || "Previous"} -> ${meta.toDepartment || "Target"}`,
        revokedOldGrants: revokedRes.count,
        grantedEntitlements: newDesired.map((d) => d.code),
        syncedApps: scimResult.syncedApps,
      },
    },
    include: { steps: true, approvals: true },
  });

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmail: actor.email,
    action: "WORKFLOW_MOVER_COMPLETED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: workflow.employeeId,
    details: {
      revokedOldGrants: revokedRes.count,
      syncedApps: scimResult.syncedApps,
    },
  });

  return completed;
}

export async function initiateLeaverWorkflow(params: {
  employeeId: string;
  reason?: string;
  actor: { userId: string; email: string };
  idempotencyKey?: string;
}) {
  const idemKey = params.idempotencyKey || `leaver-${params.employeeId}`;

  const existing = await prisma.workflowInstance.findUnique({
    where: { idempotencyKey: idemKey },
    include: { steps: true, approvals: true },
  });
  if (existing) {
    return { workflow: existing, deduplicated: true };
  }

  const employee = await prisma.employee.findUnique({
    where: { id: params.employeeId },
    include: {
      appAccounts: { include: { app: true } },
    },
  });
  if (!employee) throw new HttpError("Employee not found", 404);

  await prisma.employee.update({
    where: { id: employee.id },
    data: {
      status: "OFFBOARDING",
      terminationDate: employee.terminationDate ?? new Date(),
    },
  });

  const activeAccounts = employee.appAccounts.filter((a) => a.status === "ACTIVE");
  const deadlineAt = new Date(Date.now() + 4 * 3600_000); // Same-day SLA (4h)

  const workflow = await prisma.workflowInstance.create({
    data: {
      idempotencyKey: idemKey,
      type: "LEAVER",
      status: "IN_PROGRESS",
      employeeId: employee.id,
      initiatedById: params.actor.userId,
      summary: `Same-day leaver deprovisioning for ${employee.firstName} ${employee.lastName}`,
      deadlineAt,
      metadata: {
        reason: params.reason || "Employee separation / termination",
        targetApps: activeAccounts.map((a) => a.app.slug),
      },
    },
  });

  await prisma.workflowStep.create({
    data: {
      workflowId: workflow.id,
      stepOrder: 1,
      name: "Generate Same-Day Deprovisioning Checklist",
      stepType: "CHECKLIST",
      status: "COMPLETED",
      startedAt: new Date(),
      completedAt: new Date(),
      result: {
        appsToDeactivate: activeAccounts.map((a) => a.app.name),
      },
    },
  });

  let order = 2;
  for (const acc of activeAccounts) {
    await prisma.workflowStep.create({
      data: {
        workflowId: workflow.id,
        stepOrder: order++,
        name: `Deactivate ${acc.app.name} SCIM Account`,
        stepType: "DEPROVISION",
        status: "PENDING",
        payload: { appId: acc.appId, appSlug: acc.app.slug },
      },
    });
  }

  await prisma.workflowStep.create({
    data: {
      workflowId: workflow.id,
      stepOrder: order,
      name: "Verify Zero Active Access Remains & Close",
      stepType: "VERIFY",
      status: "PENDING",
    },
  });

  await recordAuditEvent({
    actorUserId: params.actor.userId,
    actorEmail: params.actor.email,
    action: "WORKFLOW_LEAVER_INITIATED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: employee.id,
    severity: "WARNING",
    details: {
      reason: params.reason || "Employee separation",
      appsCount: activeAccounts.length,
    },
  });

  const executed = await executeLeaverDeprovisioning(
    workflow.id,
    params.actor
  );
  return { workflow: executed, deduplicated: false };
}

export async function executeLeaverDeprovisioning(
  workflowId: string,
  actor: { userId?: string | null; email: string }
) {
  const workflow = await prisma.workflowInstance.findUnique({
    where: { id: workflowId },
    include: {
      employee: {
        include: { appAccounts: { include: { app: true } } },
      },
      steps: { orderBy: { stepOrder: "asc" } },
    },
  });
  if (!workflow) throw new HttpError("Workflow not found", 404);

  await prisma.workflowInstance.update({
    where: { id: workflow.id },
    data: { status: "PROVISIONING" },
  });

  const deprovSteps = workflow.steps.filter(
    (s) => s.stepType === "DEPROVISION" && s.status !== "COMPLETED"
  );

  const failures: string[] = [];

  for (const step of deprovSteps) {
    const payload = (step.payload ?? {}) as { appId?: string };
    if (!payload.appId) continue;

    const app = await prisma.connectedApp.findUnique({
      where: { id: payload.appId },
    });
    if (!app) continue;

    await prisma.workflowStep.update({
      where: { id: step.id },
      data: { status: "IN_PROGRESS", startedAt: new Date() },
    });

    const scimRes = await executeScimOperation({
      app,
      operation: "DEACTIVATE_USER",
      employee: workflow.employee,
      workflowId: workflow.id,
      attempt: step.retryCount + 1,
      idempotencyKey: `${workflow.id}-${app.slug}-deprov-${step.retryCount + 1}`,
    });

    if (scimRes.success) {
      // Revoke all grants tied to this app
      const appEntitlements = await prisma.entitlement.findMany({
        where: { appId: app.id },
        select: { id: true },
      });
      await prisma.accessGrant.updateMany({
        where: {
          employeeId: workflow.employeeId,
          entitlementId: { in: appEntitlements.map((e) => e.id) },
          status: { in: ["ACTIVE", "PENDING_REVOCATION", "PENDING"] },
        },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
          revokedReason: "Same-day leaver deprovisioning",
        },
      });

      await prisma.workflowStep.update({
        where: { id: step.id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          errorMessage: null,
          result: { httpStatus: scimRes.httpStatus, runId: scimRes.runId },
        },
      });
    } else {
      failures.push(`${app.name}: ${scimRes.errorMessage}`);
      await prisma.workflowStep.update({
        where: { id: step.id },
        data: {
          status: "FAILED",
          retryCount: { increment: 1 },
          errorMessage: scimRes.errorMessage,
        },
      });
    }
  }

  // Also revoke any remaining grants for apps without SCIM accounts (only if no failures remain!)
  if (failures.length === 0) {
    await prisma.accessGrant.updateMany({
      where: {
        employeeId: workflow.employeeId,
        status: { in: ["ACTIVE", "PENDING_REVOCATION", "PENDING"] },
      },
      data: {
        status: "REVOKED",
        revokedAt: new Date(),
        revokedReason: "Same-day leaver deprovisioning",
      },
    });
  }

  // CRITICAL SECURITY INVARIANT:
  // A leaver must NEVER be marked COMPLETED while ANY connected account or active grant remains active!
  await prisma.workflowInstance.update({
    where: { id: workflow.id },
    data: { status: "VERIFYING" },
  });

  const [remainingActiveAccounts, remainingActiveGrants] = await Promise.all([
    prisma.connectedAppAccount.count({
      where: { employeeId: workflow.employeeId, status: "ACTIVE" },
    }),
    prisma.accessGrant.count({
      where: {
        employeeId: workflow.employeeId,
        status: { in: ["ACTIVE", "PENDING_REVOCATION"] },
      },
    }),
  ]);

  const verifyStep = workflow.steps.find((s) => s.stepType === "VERIFY");

  if (
    failures.length > 0 ||
    remainingActiveAccounts > 0 ||
    remainingActiveGrants > 0
  ) {
    const escalationReason = `Incomplete leaver deprovisioning: ${remainingActiveAccounts} active SCIM account(s) and ${remainingActiveGrants} active grant(s) remain. ${failures.join("; ")}`.trim();

    if (verifyStep) {
      await prisma.workflowStep.update({
        where: { id: verifyStep.id },
        data: {
          status: "FAILED",
          errorMessage: escalationReason,
        },
      });
    }

    const failedWorkflow = await prisma.workflowInstance.update({
      where: { id: workflow.id },
      data: {
        status: "FAILED",
        escalatedAt: new Date(),
        escalationReason,
        errorMessage: escalationReason,
      },
      include: { steps: true, approvals: true },
    });

    await recordAuditEvent({
      actorUserId: actor.userId,
      actorEmail: actor.email,
      action: "WORKFLOW_LEAVER_ESCALATED",
      entityType: "WorkflowInstance",
      entityId: workflow.id,
      employeeId: workflow.employeeId,
      severity: "CRITICAL",
      details: {
        remainingActiveAccounts,
        remainingActiveGrants,
        failures,
      },
    });

    await createNotification({
      recipientEmail: "security@provisio.io",
      title: `CRITICAL: Leaver Deprovisioning Incomplete (${workflow.employee.firstName} ${workflow.employee.lastName})`,
      message: escalationReason,
      type: "CRITICAL",
      metadata: { workflowId: workflow.id },
    });

    return failedWorkflow;
  }

  // Zero active access remains -> safe to complete & mark employee TERMINATED
  if (verifyStep) {
    await prisma.workflowStep.update({
      where: { id: verifyStep.id },
      data: {
        status: "COMPLETED",
        startedAt: new Date(),
        completedAt: new Date(),
        result: { remainingActiveAccounts: 0, remainingActiveGrants: 0 },
      },
    });
  }

  await prisma.employee.update({
    where: { id: workflow.employeeId },
    data: { status: "TERMINATED" },
  });

  // Also disable login User account if linked
  await prisma.user.updateMany({
    where: { employeeId: workflow.employeeId },
    data: { isActive: false },
  });

  const completed = await prisma.workflowInstance.update({
    where: { id: workflow.id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      errorMessage: null,
      escalatedAt: null,
      escalationReason: null,
      auditEvidence: {
        verifiedAt: new Date().toISOString(),
        remainingActiveAccounts: 0,
        remainingActiveGrants: 0,
        allConnectorsDeactivated: true,
      },
    },
    include: { steps: true, approvals: true },
  });

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmail: actor.email,
    action: "WORKFLOW_LEAVER_COMPLETED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: workflow.employeeId,
    severity: "INFO",
    details: { remainingActiveAccounts: 0, remainingActiveGrants: 0 },
  });

  return completed;
}

export async function decideApproval(params: {
  approvalId: string;
  decision: "APPROVED" | "REJECTED";
  comment?: string;
  session: SessionPayload;
}) {
  const approval = await prisma.approval.findUnique({
    where: { id: params.approvalId },
    include: { workflow: true },
  });
  if (!approval) {
    throw new HttpError("Approval request not found", 404);
  }
  if (approval.status !== "PENDING") {
    throw new HttpError(
      `Approval has already been decided (${approval.status})`,
      409
    );
  }

  // Enforce Maker-Checker security invariant
  const check = canApproveRequest(params.session, {
    requesterId: approval.requesterId,
    subjectEmployeeId: approval.subjectEmployeeId,
  });
  if (!check.allowed) {
    await recordAuditEvent({
      actorUserId: params.session.userId,
      actorEmail: params.session.email,
      action: "APPROVAL_MAKER_CHECKER_BLOCKED",
      entityType: "Approval",
      entityId: approval.id,
      employeeId: approval.subjectEmployeeId,
      severity: "CRITICAL",
      details: { reason: check.reason },
    });
    throw new HttpError(check.reason || "Maker-checker policy violation", 403);
  }

  const updated = await prisma.approval.update({
    where: { id: approval.id },
    data: {
      status: params.decision,
      approverId: params.session.userId,
      decisionComment: params.comment || null,
      decidedAt: new Date(),
    },
  });

  await recordAuditEvent({
    actorUserId: params.session.userId,
    actorEmail: params.session.email,
    action:
      params.decision === "APPROVED"
        ? "APPROVAL_GRANTED"
        : "APPROVAL_REJECTED",
    entityType: "Approval",
    entityId: approval.id,
    employeeId: approval.subjectEmployeeId,
    severity: params.decision === "REJECTED" ? "WARNING" : "INFO",
    details: {
      workflowId: approval.workflowId,
      comment: params.comment,
    },
  });

  if (params.decision === "REJECTED") {
    if (approval.stepId) {
      await prisma.workflowStep.update({
        where: { id: approval.stepId },
        data: {
          status: "FAILED",
          completedAt: new Date(),
          errorMessage: params.comment || "Approval rejected",
        },
      });
    }
    await prisma.workflowInstance.update({
      where: { id: approval.workflowId },
      data: {
        status: "FAILED",
        errorMessage: `Approval rejected by ${params.session.email}: ${params.comment || "No comment"}`,
      },
    });
    return { approval: updated, workflowStatus: "FAILED" };
  }

  // Check if any pending approvals remain for this workflow
  const remainingPending = await prisma.approval.count({
    where: { workflowId: approval.workflowId, status: "PENDING" },
  });

  if (remainingPending === 0) {
    if (approval.stepId) {
      await prisma.workflowStep.update({
        where: { id: approval.stepId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }
    const actor = {
      userId: params.session.userId,
      email: params.session.email,
    };
    const wf =
      approval.workflow.type === "MOVER"
        ? await executeMoverProvisioning(approval.workflowId, actor)
        : approval.workflow.type === "ACCESS_REQUEST"
          ? await executeAccessRequestProvisioning(approval.workflowId, actor)
          : await executeJoinerProvisioning(approval.workflowId, actor);

    return { approval: updated, workflowStatus: wf.status };
  }

  return { approval: updated, workflowStatus: approval.workflow.status };
}

export async function executeAccessRequestProvisioning(
  workflowId: string,
  actor: { userId?: string | null; email: string }
) {
  const workflow = await prisma.workflowInstance.findUnique({
    where: { id: workflowId },
    include: { employee: true, steps: { orderBy: { stepOrder: "asc" } } },
  });
  if (!workflow) throw new HttpError("Workflow not found", 404);

  const meta = (workflow.metadata ?? {}) as { entitlementId?: string };
  if (!meta.entitlementId) {
    throw new HttpError("ACCESS_REQUEST workflow missing entitlementId", 400);
  }

  const entitlement = await prisma.entitlement.findUnique({
    where: { id: meta.entitlementId },
    include: { app: true },
  });
  if (!entitlement) throw new HttpError("Entitlement not found", 404);

  await prisma.workflowInstance.update({
    where: { id: workflow.id },
    data: { status: "PROVISIONING" },
  });

  await ensureActiveGrant({
    employeeId: workflow.employeeId,
    entitlement,
    source: "DIRECT_REQUEST",
    grantedById: actor.userId ?? workflow.initiatedById,
    workflowInstanceId: workflow.id,
  });

  // Sync SCIM groups for this app including existing active grants
  const appGrants = await prisma.accessGrant.findMany({
    where: {
      employeeId: workflow.employeeId,
      status: "ACTIVE",
      entitlement: { appId: entitlement.appId },
    },
    include: { entitlement: true },
  });

  const scimRes = await executeScimOperation({
    app: entitlement.app,
    operation: "UPDATE_GROUPS",
    employee: workflow.employee,
    workflowId: workflow.id,
    groups: appGrants.map((g) => g.entitlement.scimGroupName || g.entitlement.code),
    attempt: workflow.retryCount + 1,
    idempotencyKey: `${workflow.id}-${entitlement.app.slug}-access-${workflow.retryCount + 1}`,
  });

  if (!scimRes.success) {
    return prisma.workflowInstance.update({
      where: { id: workflow.id },
      data: { status: "FAILED", errorMessage: scimRes.errorMessage },
      include: { steps: true, approvals: true },
    });
  }

  const completed = await prisma.workflowInstance.update({
    where: { id: workflow.id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      errorMessage: null,
      auditEvidence: {
        verifiedAt: new Date().toISOString(),
        grantedEntitlement: entitlement.code,
        syncedApp: entitlement.app.slug,
      },
    },
    include: { steps: true, approvals: true },
  });

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmail: actor.email,
    action: "ACCESS_REQUEST_PROVISIONED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: workflow.employeeId,
    details: { entitlementCode: entitlement.code, app: entitlement.app.slug },
  });

  return completed;
}

export async function retryWorkflow(
  workflowId: string,
  actor: { userId: string; email: string }
) {
  const workflow = await prisma.workflowInstance.findUnique({
    where: { id: workflowId },
    include: { approvals: true },
  });
  if (!workflow) throw new HttpError("Workflow not found", 404);
  if (workflow.status === "COMPLETED") {
    throw new HttpError("Completed workflow does not require retry", 400);
  }
  if (workflow.status === "AWAITING_APPROVAL") {
    throw new HttpError(
      "Workflow is awaiting approval and cannot bypass approval gate",
      400
    );
  }
  if (workflow.approvals.some((a) => a.status === "REJECTED")) {
    throw new HttpError(
      "Workflow was rejected at approval gate and cannot be retried",
      400
    );
  }

  await prisma.workflowInstance.update({
    where: { id: workflowId },
    data: { retryCount: { increment: 1 } },
  });

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmail: actor.email,
    action: "WORKFLOW_RETRY_TRIGGERED",
    entityType: "WorkflowInstance",
    entityId: workflow.id,
    employeeId: workflow.employeeId,
    severity: "INFO",
    details: { attempt: workflow.retryCount + 1, type: workflow.type },
  });

  if (workflow.type === "LEAVER") {
    return executeLeaverDeprovisioning(workflowId, actor);
  }
  if (workflow.type === "MOVER") {
    return executeMoverProvisioning(workflowId, actor);
  }
  if (workflow.type === "ACCESS_REQUEST") {
    return executeAccessRequestProvisioning(workflowId, actor);
  }
  return executeJoinerProvisioning(workflowId, actor);
}

export async function scanAndEscalateDeadlines(actor: {
  userId?: string | null;
  email: string;
}) {
  const now = new Date();
  const overdueWorkflows = await prisma.workflowInstance.findMany({
    where: {
      status: {
        in: ["PENDING", "IN_PROGRESS", "AWAITING_APPROVAL", "PROVISIONING", "FAILED"],
      },
      deadlineAt: { lt: now },
      escalatedAt: null,
    },
    include: { employee: true },
  });

  for (const wf of overdueWorkflows) {
    const reason = `SLA deadline (${wf.deadlineAt?.toISOString()}) breached for ${wf.type} workflow.`;
    await prisma.workflowInstance.update({
      where: { id: wf.id },
      data: {
        escalatedAt: now,
        escalationReason: reason,
      },
    });
    await recordAuditEvent({
      actorUserId: actor.userId,
      actorEmail: actor.email,
      action: "WORKFLOW_DEADLINE_ESCALATED",
      entityType: "WorkflowInstance",
      entityId: wf.id,
      employeeId: wf.employeeId,
      severity: "CRITICAL",
      details: { reason },
    });
  }

  // Also escalate overdue pending approvals & overdue active review campaigns
  await prisma.approval.updateMany({
    where: { status: "PENDING", deadlineAt: { lt: now } },
    data: { status: "ESCALATED" },
  });

  await prisma.reviewCampaign.updateMany({
    where: { status: "ACTIVE", dueDate: { lt: now } },
    data: { status: "OVERDUE" },
  });

  return overdueWorkflows.length;
}
