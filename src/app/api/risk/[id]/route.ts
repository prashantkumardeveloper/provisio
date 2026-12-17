import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  apiError,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";

const patchRiskSchema = z.object({
  status: z.enum(["OPEN", "ACKNOWLEDGED", "RESOLVED"]),
  revokeGrant: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("risk:analyze");
    const { id } = await context.params;
    const body = await req.json();
    const data = patchRiskSchema.parse(body);

    const finding = await prisma.riskFinding.findUnique({ where: { id } });
    if (!finding) return apiError("Risk finding not found", 404);

    if (data.revokeGrant && finding.accessGrantId) {
      await prisma.accessGrant.update({
        where: { id: finding.accessGrantId },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
          revokedReason: "Remediated from AI/ML Risk Intelligence finding",
        },
      });
    }

    const updated = await prisma.riskFinding.update({
      where: { id },
      data: {
        status: data.revokeGrant ? "RESOLVED" : data.status,
        resolvedAt:
          data.status === "RESOLVED" || data.revokeGrant ? new Date() : null,
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: data.revokeGrant
        ? "RISK_FINDING_REMEDIATED_AND_REVOKED"
        : "RISK_FINDING_UPDATED",
      entityType: "RiskFinding",
      entityId: finding.id,
      employeeId: finding.employeeId,
      severity: data.revokeGrant ? "WARNING" : "INFO",
      details: { status: updated.status, revokeGrant: Boolean(data.revokeGrant) },
    });

    return apiOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
