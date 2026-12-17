import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  apiError,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("access:manage");
    const { id } = await context.params;

    const account = await prisma.connectedAppAccount.findUnique({
      where: { id },
      include: { app: true },
    });
    if (!account) return apiError("Account not found", 404);

    const updated = await prisma.connectedAppAccount.update({
      where: { id },
      data: {
        status: "DEACTIVATED",
        groups: [],
        lastSyncedAt: new Date(),
      },
    });

    await prisma.connectorRun.create({
      data: {
        appId: account.appId,
        employeeId: account.employeeId,
        operation: "DEACTIVATE_USER",
        status: "SUCCESS",
        httpStatus: 200,
        durationMs: 32,
        requestPayload: { externalId: account.externalId, active: false, reason: "Orphan remediation" },
        responsePayload: { active: false },
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ORPHAN_ACCOUNT_DEACTIVATED",
      entityType: "ConnectedAppAccount",
      entityId: account.id,
      employeeId: account.employeeId,
      severity: "WARNING",
      details: { app: account.app.name, username: account.username },
    });

    return apiOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
