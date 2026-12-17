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

const updateRoleSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  description: z.string().optional(),
  isPrivileged: z.boolean().optional(),
  riskLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  entitlementIds: z.array(z.string()).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("access:manage");
    const { id } = await context.params;
    const body = await req.json();
    const data = updateRoleSchema.parse(body);

    const existing = await prisma.role.findUnique({ where: { id } });
    if (!existing) return apiError("Role not found", 404);

    const updated = await prisma.$transaction(async (tx) => {
      if (data.entitlementIds) {
        await tx.roleEntitlement.deleteMany({ where: { roleId: id } });
        if (data.entitlementIds.length > 0) {
          await tx.roleEntitlement.createMany({
            data: data.entitlementIds.map((entitlementId) => ({
              roleId: id,
              entitlementId,
              isRequired: true,
            })),
          });
        }
      }

      return tx.role.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description,
          isPrivileged: data.isPrivileged,
          riskLevel: data.riskLevel,
        },
        include: {
          roleEntitlements: { include: { entitlement: true } },
        },
      });
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ROLE_UPDATED",
      entityType: "Role",
      entityId: id,
      details: data,
    });

    return apiOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("access:manage");
    const { id } = await context.params;

    const existing = await prisma.role.findUnique({ where: { id } });
    if (!existing) return apiError("Role not found", 404);

    await prisma.role.delete({ where: { id } });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ROLE_DELETED",
      entityType: "Role",
      entityId: id,
      severity: "WARNING",
      details: { code: existing.code, name: existing.name },
    });

    return apiOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
