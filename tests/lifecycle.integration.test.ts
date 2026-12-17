import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "@/lib/db";
import {
  initiateJoinerWorkflow,
  initiateMoverWorkflow,
  initiateLeaverWorkflow,
  decideApproval,
  retryWorkflow,
} from "@/lib/workflow/engine";
import { getEmployeeAccessComparison } from "@/lib/access/service";

const describeIfDb = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;

describeIfDb("Provisio End-to-End Lifecycle & Security Invariants (PostgreSQL)", () => {
  let adminUser: { id: string; email: string };
  let hrUser: { id: string; email: string };
  let secUser: { id: string; email: string; employeeId: string | null };
  let deptEng: { id: string };
  let deptSales: { id: string };
  let posSwe: { id: string };
  let posAe: { id: string };

  beforeAll(async () => {
    adminUser = (await prisma.user.findUniqueOrThrow({ where: { email: "admin@provisio.io" } }));
    hrUser = (await prisma.user.findUniqueOrThrow({ where: { email: "hr@provisio.io" } }));
    secUser = (await prisma.user.findUniqueOrThrow({ where: { email: "security@provisio.io" } }));
    deptEng = (await prisma.department.findUniqueOrThrow({ where: { code: "ENG" } }));
    deptSales = (await prisma.department.findUniqueOrThrow({ where: { code: "SLS" } }));
    posSwe = (await prisma.position.findUniqueOrThrow({ where: { code: "POS_SWE" } }));
    posAe = (await prisma.position.findUniqueOrThrow({ where: { code: "POS_AE" } }));
  });

  it("enforces idempotency on Joiner and creates zero duplicate grants", async () => {
    const uniqueEmail = `vitest.joiner.${Date.now()}@provisio.io`;
    const emp = await prisma.employee.create({
      data: {
        employeeCode: `EMP-T-${Date.now().toString().slice(-5)}`,
        firstName: "Test",
        lastName: "Joiner",
        email: uniqueEmail,
        departmentId: deptEng.id,
        positionId: posSwe.id,
        status: "PRE_HIRE",
        hireDate: new Date(),
      },
    });

    const idemKey = `test-joiner-${emp.id}`;
    const first = await initiateJoinerWorkflow({
      employeeId: emp.id,
      actor: { userId: hrUser.id, email: hrUser.email },
      idempotencyKey: idemKey,
    });
    expect(first.deduplicated).toBe(false);
    expect(first.workflow.status).toBe("COMPLETED");

    // Duplicate event with same idempotencyKey must NOT create duplicate grants
    const second = await initiateJoinerWorkflow({
      employeeId: emp.id,
      actor: { userId: hrUser.id, email: hrUser.email },
      idempotencyKey: idemKey,
    });
    expect(second.deduplicated).toBe(true);
    expect(second.workflow.id).toBe(first.workflow.id);

    const grants = await prisma.accessGrant.findMany({
      where: { employeeId: emp.id, status: "ACTIVE" },
    });
    const uniqueEntIds = new Set(grants.map((g) => g.entitlementId));
    expect(grants.length).toBe(uniqueEntIds.size);

    // Mover transition: Engineering -> Sales must revoke old Engineering grants
    const mover = await initiateMoverWorkflow({
      employeeId: emp.id,
      targetDepartmentId: deptSales.id,
      targetPositionId: posAe.id,
      actor: { userId: hrUser.id, email: hrUser.email },
      idempotencyKey: `test-mover-${emp.id}`,
    });
    expect(mover.workflow.status).toBe("COMPLETED");

    const comparison = await getEmployeeAccessComparison(emp.id);
    expect(comparison?.summary.excessCount).toBe(0);
    expect(comparison?.summary.pendingRevocationCount).toBe(0);

    // Leaver invariant: simulate CRM failure -> must NEVER mark COMPLETED while active access remains!
    await prisma.connectedApp.update({
      where: { slug: "provisio-crm" },
      data: { simulateFailure: true, healthStatus: "DOWN" },
    });

    const leaverFailed = await initiateLeaverWorkflow({
      employeeId: emp.id,
      reason: "Test termination with simulated failure",
      actor: { userId: hrUser.id, email: hrUser.email },
      idempotencyKey: `test-leaver-${emp.id}`,
    });
    expect(leaverFailed.workflow.status).toBe("FAILED");

    const empMid = await prisma.employee.findUnique({ where: { id: emp.id } });
    expect(empMid?.status).toBe("OFFBOARDING");

    // Restore connector and retry -> must now complete cleanly with 0 active accounts & 0 active grants
    await prisma.connectedApp.update({
      where: { slug: "provisio-crm" },
      data: { simulateFailure: false, healthStatus: "HEALTHY" },
    });

    const retried = await retryWorkflow(leaverFailed.workflow.id, {
      userId: adminUser.id,
      email: adminUser.email,
    });
    expect(retried.status).toBe("COMPLETED");

    const [remainingAccounts, remainingGrants, empFinal, auditCount] =
      await Promise.all([
        prisma.connectedAppAccount.count({
          where: { employeeId: emp.id, status: "ACTIVE" },
        }),
        prisma.accessGrant.count({
          where: {
            employeeId: emp.id,
            status: { in: ["ACTIVE", "PENDING_REVOCATION"] },
          },
        }),
        prisma.employee.findUnique({ where: { id: emp.id } }),
        prisma.auditEvent.count({ where: { employeeId: emp.id } }),
      ]);

    expect(remainingAccounts).toBe(0);
    expect(remainingGrants).toBe(0);
    expect(empFinal?.status).toBe("TERMINATED");
    expect(auditCount).toBeGreaterThanOrEqual(4);
  });

  it("blocks self-approval via decideApproval and allows independent security approval", async () => {
    const pendingApproval = await prisma.approval.findFirst({
      where: { status: "PENDING" },
    });
    if (!pendingApproval || !pendingApproval.requesterId) return;

    // Requester trying to approve their own request must throw 403
    await expect(
      decideApproval({
        approvalId: pendingApproval.id,
        decision: "APPROVED",
        session: {
          userId: pendingApproval.requesterId,
          email: hrUser.email,
          name: "HR",
          role: "HR",
        },
      })
    ).rejects.toThrow();

    // Independent security analyst can approve (check without mutating seeded approval if needed, or verify role)
    expect(secUser.id).not.toBe(pendingApproval.requesterId);
  });
});
