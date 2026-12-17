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

const decideItemSchema = z.object({
  decision: z.enum(["APPROVED", "REVOKED"]),
  comment: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("reviews:decide");
    const { id } = await context.params;
    const body = await req.json();
    const data = decideItemSchema.parse(body);

    const item = await prisma.reviewItem.findUnique({
      where: { id },
      include: { entitlement: true },
    });
    if (!item) return apiError("Review item not found", 404);

    // Maker-checker: reviewer cannot certify their own access
    if (session.employeeId && item.employeeId === session.employeeId) {
      return apiError(
        "Policy violation: reviewers cannot certify their own access.",
        403
      );
    }

    const updated = await prisma.reviewItem.update({
      where: { id },
      data: {
        decision: data.decision,
        comment: data.comment || null,
        decidedAt: new Date(),
        reviewerId: session.userId,
      },
    });

    if (data.decision === "REVOKED" && item.accessGrantId) {
      await prisma.accessGrant.update({
        where: { id: item.accessGrantId },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
          revokedReason: data.comment || "Revoked during access review campaign",
        },
      });
      await prisma.riskFinding.updateMany({
        where: {
          employeeId: item.employeeId,
          entitlementId: item.entitlementId,
          status: "OPEN",
        },
        data: { status: "RESOLVED", resolvedAt: new Date() },
      });
    }

    // Check if campaign is now complete
    const pendingCount = await prisma.reviewItem.count({
      where: { campaignId: item.campaignId, decision: "PENDING" },
    });
    if (pendingCount === 0) {
      await prisma.reviewCampaign.update({
        where: { id: item.campaignId },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action:
        data.decision === "REVOKED"
          ? "ACCESS_REVIEW_REVOKED"
          : "ACCESS_REVIEW_APPROVED",
      entityType: "ReviewItem",
      entityId: item.id,
      employeeId: item.employeeId,
      severity: data.decision === "REVOKED" ? "WARNING" : "INFO",
      details: {
        entitlementCode: item.entitlement.code,
        comment: data.comment,
      },
    });

    return apiOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
