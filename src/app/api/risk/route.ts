import { prisma } from "@/lib/db";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { runRiskIntelligenceScan } from "@/lib/risk/client";

export async function GET() {
  try {
    await requirePermission("risk:read");

    const [findings, analysis] = await Promise.all([
      prisma.riskFinding.findMany({
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              firstName: true,
              lastName: true,
              department: { select: { name: true } },
              position: { select: { title: true } },
            },
          },
          entitlement: {
            include: { app: { select: { name: true } } },
          },
        },
        orderBy: [{ status: "asc" }, { riskScore: "desc" }],
      }),
      runRiskIntelligenceScan(),
    ]);

    return apiOk({
      findings,
      mlMetadata: {
        source: analysis.source,
        model: analysis.model,
        analyzedEmployees: analysis.analyzed_employees,
        advisoryNotice: analysis.advisory_notice,
      },
      roleMiningSuggestions: analysis.role_mining_suggestions,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
