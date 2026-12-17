import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { setSessionCookie, signSessionToken } from "@/lib/auth/session";
import { apiError, apiOk, handleApiError } from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      await recordAuditEvent({
        actorEmail: email,
        action: "AUTH_LOGIN_FAILED",
        entityType: "User",
        entityId: user?.id ?? "unknown",
        severity: "WARNING",
        details: { reason: !user ? "User not found" : !user.isActive ? "Account disabled" : "Invalid password" },
      });
      return apiError("Invalid email or password", 401);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      employeeId: user.employeeId,
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";
    await setSessionCookie(token, isHttps);

    await recordAuditEvent({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "AUTH_LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      employeeId: user.employeeId,
      severity: "INFO",
      details: { role: user.role },
    });

    return apiOk({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        employeeId: user.employeeId,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
