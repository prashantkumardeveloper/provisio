import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { apiError, apiOk, handleApiError, requireSession } from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";

const profileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(100).optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json();
    const data = profileSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
    });
    if (!user) return apiError("User not found", 404);

    const updates: { name?: string; passwordHash?: string } = {};
    if (data.name) updates.name = data.name;

    if (data.newPassword) {
      if (
        !data.currentPassword ||
        !verifyPassword(data.currentPassword, user.passwordHash)
      ) {
        return apiError("Current password is incorrect", 400);
      }
      updates.passwordHash = hashPassword(data.newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updates,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        employeeId: true,
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "USER_PROFILE_UPDATED",
      entityType: "User",
      entityId: user.id,
      details: { changedName: Boolean(data.name), changedPassword: Boolean(data.newPassword) },
    });

    return apiOk(updated);
  } catch (err) {
    return handleApiError(err);
  }
}
