import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  apiCreated,
  apiError,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";
import { executeScimOperation } from "@/lib/scim/connector";

const createGrantSchema = z.object({
  employeeId: z.string().min(1),
  entitlementId: z.string().min(1),
  expiresAt: z.string().optional().nullable(),
  justification: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requirePermission("access:read");
    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get("employeeId");
    const filter = searchParams.get("filter"); // "expiring" | "excess" | "pending_revocation"

    const grants = await prisma.accessGrant.findMany({
      where: {
        ...(employeeId ? { employeeId } : {}),
        ...(filter === "pending_revocation"
          ? { status: "PENDING_REVOCATION" }
          : { status: { in: ["ACTIVE", "PENDING_REVOCATION", "PENDING"] } }),
      },
      include: {
        employee: {
          include: {
            department: { select: { name: true } },
            position: { select: { title: true } },
            desiredRoles: {
              include: {
                role: { include: { roleEntitlements: true } },
              },
            },
          },
        },
        entitlement: {
          include: { app: { select: { id: true, name: true, slug: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 86400_000);

    const enriched = grants.map((g) => {
      const desiredIds = new Set(
        g.employee.desiredRoles.flatMap((er) =>
          er.role.roleEntitlements.map((re) => re.entitlementId)
        )
      );
      const isDesired = desiredIds.has(g.entitlementId);
      const isExpiringSoon = Boolean(
        g.expiresAt && g.expiresAt <= in14Days && g.expiresAt >= now
      );
      return {
        id: g.id,
        employeeId: g.employeeId,
        employeeName: `${g.employee.firstName} ${g.employee.lastName}`,
        employeeCode: g.employee.employeeCode,
        department: g.employee.department.name,
        position: g.employee.position.title,
        entitlementId: g.entitlementId,
        entitlementCode: g.entitlement.code,
        entitlementName: g.entitlement.name,
        sensitivity: g.entitlement.sensitivity,
        appName: g.entitlement.app.name,
        source: g.source,
        status: g.status,
        grantedAt: g.grantedAt,
        expiresAt: g.expiresAt,
        scheduledRevokeAt: g.scheduledRevokeAt,
        isDesired,
        isExcess: g.status === "ACTIVE" && !isDesired,
        isExpiringSoon,
      };
    });

    const filtered =
      filter === "excess"
        ? enriched.filter((g) => g.isExcess)
        : filter === "expiring"
          ? enriched.filter((g) => g.isExpiringSoon)
          : enriched;

    return apiOk({ grants: filtered });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("access:manage");
    const body = await req.json();
    const data = createGrantSchema.parse(body);

    const [employee, entitlement] = await Promise.all([
      prisma.employee.findUnique({ where: { id: data.employeeId } }),
      prisma.entitlement.findUnique({
        where: { id: data.entitlementId },
        include: { app: true },
      }),
    ]);

    if (!employee || !entitlement) {
      return apiError("Employee or entitlement not found", 404);
    }

    // Duplicate grant guard
    const existing = await prisma.accessGrant.findFirst({
      where: {
        employeeId: employee.id,
        entitlementId: entitlement.id,
        status: "ACTIVE",
      },
    });
    if (existing) {
      return apiOk({ grant: existing, deduplicated: true });
    }

    // If entitlement requires approval, create ACCESS_REQUEST workflow + approval gate
    if (entitlement.requiresApproval) {
      const wf = await prisma.workflowInstance.create({
        data: {
          idempotencyKey: `access-req-${employee.id}-${entitlement.id}-${Date.now()}`,
          type: "ACCESS_REQUEST",
          status: "AWAITING_APPROVAL",
          employeeId: employee.id,
          initiatedById: session.userId,
          summary: `Sensitive access request: ${entitlement.name} for ${employee.firstName} ${employee.lastName}`,
          deadlineAt: new Date(Date.now() + 24 * 3600_000),
          metadata: { entitlementId: entitlement.id, justification: data.justification },
        },
      });
      const step = await prisma.workflowStep.create({
        data: {
          workflowId: wf.id,
          stepOrder: 1,
          name: `Approve ${entitlement.name}`,
          stepType: "APPROVAL",
          status: "AWAITING_APPROVAL",
          startedAt: new Date(),
        },
      });
      const approval = await prisma.approval.create({
        data: {
          workflowId: wf.id,
          stepId: step.id,
          requesterId: session.userId,
          subjectEmployeeId: employee.id,
          requiredRole: "SECURITY_ANALYST",
          entitlementId: entitlement.id,
          title: `Approve ${entitlement.name} for ${employee.firstName} ${employee.lastName}`,
          description: data.justification || `Direct sensitive access grant request.`,
          status: "PENDING",
          deadlineAt: new Date(Date.now() + 24 * 3600_000),
        },
      });

      await recordAuditEvent({
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "SENSITIVE_ACCESS_REQUESTED",
        entityType: "Approval",
        entityId: approval.id,
        employeeId: employee.id,
        severity: "WARNING",
        details: { entitlementCode: entitlement.code },
      });

      return apiCreated({ pendingApproval: true, workflow: wf, approval });
    }

    const expiresAt = data.expiresAt
      ? new Date(data.expiresAt)
      : entitlement.defaultExpiryDays
        ? new Date(Date.now() + entitlement.defaultExpiryDays * 86400_000)
        : null;

    const grant = await prisma.accessGrant.create({
      data: {
        employeeId: employee.id,
        entitlementId: entitlement.id,
        source: "DIRECT_REQUEST",
        status: "ACTIVE",
        grantedById: session.userId,
        grantedAt: new Date(),
        expiresAt,
      },
    });

    await executeScimOperation({
      app: entitlement.app,
      operation: "UPDATE_GROUPS",
      employee,
      groups: [entitlement.scimGroupName || entitlement.code],
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ACCESS_GRANTED",
      entityType: "AccessGrant",
      entityId: grant.id,
      employeeId: employee.id,
      details: { entitlementCode: entitlement.code },
    });

    return apiCreated({ grant });
  } catch (err) {
    return handleApiError(err);
  }
}
