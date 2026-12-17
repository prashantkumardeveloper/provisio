import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  apiCreated,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";

const roleSchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(80),
  description: z.string().optional(),
  departmentId: z.string().optional().nullable(),
  isPrivileged: z.boolean().optional().default(false),
  riskLevel: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional().default("LOW"),
  entitlementIds: z.array(z.string()).optional().default([]),
});

export async function GET() {
  try {
    await requirePermission("access:read");
    const roles = await prisma.role.findMany({
      include: {
        department: { select: { id: true, name: true } },
        roleEntitlements: {
          include: {
            entitlement: {
              include: { app: { select: { id: true, name: true, slug: true } } },
            },
          },
        },
        _count: { select: { employeeRoles: true } },
      },
      orderBy: { name: "asc" },
    });
    return apiOk({ roles });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("access:manage");
    const body = await req.json();
    const data = roleSchema.parse(body);

    const role = await prisma.role.create({
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        description: data.description,
        departmentId: data.departmentId || null,
        isPrivileged: data.isPrivileged,
        riskLevel: data.riskLevel,
        roleEntitlements: {
          create: data.entitlementIds.map((entitlementId) => ({
            entitlementId,
            isRequired: true,
          })),
        },
      },
      include: {
        roleEntitlements: { include: { entitlement: true } },
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ROLE_CREATED",
      entityType: "Role",
      entityId: role.id,
      details: { code: role.code, entitlementsCount: data.entitlementIds.length },
    });

    return apiCreated(role);
  } catch (err) {
    return handleApiError(err);
  }
}
