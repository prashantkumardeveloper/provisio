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

const createCampaignSchema = z.object({
  name: z.string().min(3).max(120),
  description: z.string().optional(),
  dueDays: z.number().int().min(1).max(90).default(14),
  scope: z.enum(["PRIVILEGED_AND_EXCESS", "ALL_ACTIVE"]).default("PRIVILEGED_AND_EXCESS"),
});

export async function GET() {
  try {
    await requirePermission("reviews:read");
    const campaigns = await prisma.reviewCampaign.findMany({
      include: {
        createdBy: { select: { name: true, email: true } },
        items: {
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
            reviewer: { select: { id: true, name: true, email: true } },
          },
          orderBy: [{ decision: "asc" }, { dueDate: "asc" }],
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const now = new Date();
    const enriched = campaigns.map((c) => {
      const total = c.items.length;
      const completed = c.items.filter((i) => i.decision !== "PENDING").length;
      const approved = c.items.filter((i) => i.decision === "APPROVED").length;
      const revoked = c.items.filter((i) => i.decision === "REVOKED").length;
      const overdue = c.items.filter(
        (i) => i.decision === "PENDING" && i.dueDate < now
      ).length;
      return {
        ...c,
        summary: {
          total,
          completed,
          pending: total - completed,
          approved,
          revoked,
          overdue,
          completionPct: total > 0 ? Math.round((completed / total) * 100) : 100,
        },
      };
    });

    return apiOk({ campaigns: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("reviews:manage");
    const body = await req.json();
    const data = createCampaignSchema.parse(body);

    const dueDate = new Date(Date.now() + data.dueDays * 86400_000);

    const grants = await prisma.accessGrant.findMany({
      where: {
        status: "ACTIVE",
        ...(data.scope === "PRIVILEGED_AND_EXCESS"
          ? {
              entitlement: {
                sensitivity: { in: ["MEDIUM", "HIGH", "CRITICAL"] },
              },
            }
          : {}),
      },
      include: {
        employee: {
          include: {
            manager: { include: { userAccount: true } },
          },
        },
      },
      take: 50,
    });

    const fallbackReviewer = await prisma.user.findFirst({
      where: { role: { in: ["MANAGER", "SECURITY_ANALYST", "ADMIN"] } },
    });

    const campaign = await prisma.reviewCampaign.create({
      data: {
        name: data.name,
        description: data.description,
        status: "ACTIVE",
        createdById: session.userId,
        dueDate,
        items: {
          create: grants.map((g) => ({
            employeeId: g.employeeId,
            reviewerId:
              g.employee.manager?.userAccount?.id ?? fallbackReviewer?.id ?? null,
            accessGrantId: g.id,
            entitlementId: g.entitlementId,
            decision: "PENDING",
            dueDate,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "ACCESS_REVIEW_CAMPAIGN_CREATED",
      entityType: "ReviewCampaign",
      entityId: campaign.id,
      details: { name: campaign.name, itemsCount: campaign.items.length },
    });

    return apiCreated(campaign);
  } catch (err) {
    return handleApiError(err);
  }
}
