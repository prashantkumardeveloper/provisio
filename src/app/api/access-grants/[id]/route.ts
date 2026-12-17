import { NextRequest } from "next/server";
import {
  apiError,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";
import { revokeGrantAndSyncScim } from "@/lib/access/service";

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

    const result = await revokeGrantAndSyncScim(id, reason);
    if (!result) return apiError("Access grant not found", 404);

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ACCESS_REVOKED",
      entityType: "AccessGrant",
      entityId: result.grant.id,
      employeeId: result.grant.employeeId,
      severity: "WARNING",
      details: { entitlementCode: result.grant.entitlement.code, reason },
    });

    return apiOk(result.revoked);
  } catch (err) {
    return handleApiError(err);
  }
}
