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

const patchConnectorSchema = z.object({
  simulateFailure: z.boolean().optional(),
  simulateSlowMs: z.number().int().min(0).max(5000).optional(),
  runHealthCheck: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const session = await requirePermission("connectors:manage");
    const { slug } = await context.params;
    const body = await req.json();
    const data = patchConnectorSchema.parse(body);

    const app = await prisma.connectedApp.findUnique({ where: { slug } });
    if (!app) return apiError("Connector app not found", 404);

    const nextFailure = data.simulateFailure ?? app.simulateFailure;
    const nextSlow = data.simulateSlowMs ?? app.simulateSlowMs;
    const nextHealth = nextFailure
      ? "DOWN"
      : nextSlow > 1000
        ? "DEGRADED"
        : "HEALTHY";

    const updated = await prisma.connectedApp.update({
      where: { slug },
      data: {
        simulateFailure: nextFailure,
        simulateSlowMs: nextSlow,
        healthStatus: nextHealth,
        lastHealthCheck: new Date(),
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "SCIM_CONNECTOR_CONFIG_UPDATED",
      entityType: "ConnectedApp",
      entityId: app.id,
      severity: nextFailure ? "WARNING" : "INFO",
      details: {
        slug,
        simulateFailure: nextFailure,
        simulateSlowMs: nextSlow,
        healthStatus: nextHealth,
      },
    });

    return apiOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
