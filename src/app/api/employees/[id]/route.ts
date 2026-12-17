import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  apiError,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import { getEmployeeAccessComparison } from "@/lib/access/service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("employees:read");
    const { id } = await context.params;

    const comparison = await getEmployeeAccessComparison(id);
    if (!comparison) {
      return apiError("Employee not found", 404);
    }

    const [workflows, auditEvents, riskFindings] = await Promise.all([
      prisma.workflowInstance.findMany({
        where: { employeeId: id },
        include: {
          steps: { orderBy: { stepOrder: "asc" } },
          approvals: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditEvent.findMany({
        where: { employeeId: id },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      prisma.riskFinding.findMany({
        where: { employeeId: id },
        include: { entitlement: true },
        orderBy: { riskScore: "desc" },
      }),
    ]);

    return apiOk({
      ...comparison,
      workflows,
      auditEvents,
      riskFindings,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
