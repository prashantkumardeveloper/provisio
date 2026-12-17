import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  apiError,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("access:manage");
    const { id } = await context.params;
    const reason =
      new URL(req.url).searchParams.get("reason") ||
      "Revoked by governance administrator";

    const grant = await prisma.accessGrant.findUnique({
      where: { id },
      include: { entitlement: true },
    });
    if (!grant) return apiError("Access grant not found", 404);

    const revoked = await prisma.accessGrant.update({
      where: { id },
      data: {
        status: "REVOKED",
        revokedAt: new Date(),
        revokedReason: reason,
      },
    });

    // Resolve any open risk finding tied to this grant
    await prisma.riskFinding.updateMany({
      where: {
        employeeId: grant.employeeId,
        entitlementId: grant.entitlementId,
        status: "OPEN",
      },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ACCESS_REVOKED",
      entityType: "AccessGrant",
      entityId: grant.id,
      employeeId: grant.employeeId,
      severity: "WARNING",
      details: { entitlementCode: grant.entitlement.code, reason },
    });

    return apiOk(revoked);
  } catch (err) {
    return handleApiError(err);
  }
}
