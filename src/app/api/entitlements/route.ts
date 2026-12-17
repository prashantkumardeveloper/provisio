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

const entitlementSchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(100),
  description: z.string().optional(),
  appId: z.string().min(1),
  resourceType: z.string().optional().default("PERMISSION"),
  scimGroupName: z.string().optional(),
  sensitivity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("LOW"),
  requiresApproval: z.boolean().default(false),
  defaultExpiryDays: z.number().int().positive().optional().nullable(),
});

export async function GET() {
  try {
    await requirePermission("access:read");
    const entitlements = await prisma.entitlement.findMany({
      include: {
        app: { select: { id: true, name: true, slug: true } },
        _count: {
          select: {
            accessGrants: { where: { status: "ACTIVE" } },
            roleEntitlements: true,
          },
        },
      },
      orderBy: [{ sensitivity: "desc" }, { name: "asc" }],
    });
    return apiOk({ entitlements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("access:manage");
    const body = await req.json();
    const data = entitlementSchema.parse(body);

    const entitlement = await prisma.entitlement.create({
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        description: data.description,
        appId: data.appId,
        resourceType: data.resourceType,
        scimGroupName: data.scimGroupName,
        sensitivity: data.sensitivity,
        requiresApproval: data.requiresApproval,
        defaultExpiryDays: data.defaultExpiryDays ?? null,
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ENTITLEMENT_CREATED",
      entityType: "Entitlement",
      entityId: entitlement.id,
      details: { code: entitlement.code, sensitivity: entitlement.sensitivity },
    });

    return apiCreated(entitlement);
  } catch (err) {
    return handleApiError(err);
  }
}
