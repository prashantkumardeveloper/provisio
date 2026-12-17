import { prisma } from "@/lib/db";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { detectOrphanAccounts } from "@/lib/access/service";

export async function GET() {
  try {
    await requirePermission("dashboard:read");

    const [
      totalEmployees,
      activeEmployees,
      pendingOnboarding,
      changingDepartments,
      pendingOffboarding,
      pendingApprovals,
      excessFindings,
      orphans,
      recentWorkflows,
      riskFindings,
      allWorkflows,
      failedConnectorRuns,
      overdueReviews,
    ] = await Promise.all([
      prisma.employee.count(),
      prisma.employee.count({ where: { status: "ACTIVE" } }),
      prisma.employee.count({ where: { status: "PRE_HIRE" } }),
      prisma.employee.count({ where: { status: "TRANSFERRING" } }),
      prisma.employee.count({ where: { status: "OFFBOARDING" } }),
      prisma.approval.count({ where: { status: "PENDING" } }),
      prisma.riskFinding.count({ where: { status: "OPEN" } }),
      detectOrphanAccounts(),
      prisma.workflowInstance.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              department: { select: { name: true } },
            },
          },
        },
      }),
      prisma.riskFinding.findMany({
        where: { status: "OPEN" },
        select: { severity: true, riskScore: true },
      }),
      prisma.workflowInstance.findMany({
        select: { type: true, status: true, createdAt: true },
      }),
      prisma.connectorRun.count({ where: { status: "FAILED" } }),
      prisma.reviewItem.count({
        where: { decision: "PENDING", dueDate: { lt: new Date() } },
      }),
    ]);

    const riskBuckets = {
      CRITICAL: 0,
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
    };
    for (const r of riskFindings) {
      riskBuckets[r.severity] += 1;
    }

    const riskDistribution = [
      { level: "Critical", count: riskBuckets.CRITICAL, fill: "#ef4444" },
      { level: "High", count: riskBuckets.HIGH, fill: "#f97316" },
      { level: "Medium", count: riskBuckets.MEDIUM, fill: "#eab308" },
      { level: "Low", count: riskBuckets.LOW, fill: "#22c55e" },
    ];

    // Group onboarding vs offboarding across last 6 months + current activity
    const months: Array<{
      month: string;
      onboarding: number;
      transfers: number;
      offboarding: number;
    }> = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString("en-US", { month: "short" });
      const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
      const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 1);

      let onboarding = 0;
      let transfers = 0;
      let offboarding = 0;
      for (const wf of allWorkflows) {
        if (wf.createdAt >= mStart && wf.createdAt < mEnd) {
          if (wf.type === "JOINER") onboarding += 1;
          else if (wf.type === "MOVER") transfers += 1;
          else if (wf.type === "LEAVER") offboarding += 1;
        }
      }
      months.push({ month: label, onboarding, transfers, offboarding });
    }

    return apiOk({
      kpis: {
        totalEmployees,
        activeEmployees,
        pendingOnboarding,
        pendingApprovals,
        changingDepartments,
        pendingOffboarding,
        excessAccessDetected: excessFindings,
        orphanAccounts: orphans.length,
        failedConnectorRuns,
        overdueReviews,
      },
      recentWorkflows,
      riskDistribution,
      lifecycleAnalytics: months,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
