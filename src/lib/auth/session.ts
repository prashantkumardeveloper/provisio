import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserRole } from "@prisma/client";
import { getEnv } from "@/config/env";

export const SESSION_COOKIE_NAME = "provisio_session";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  employeeId?: string | null;
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().authSecret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const ttlHours = getEnv().sessionTtlHours;
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    employeeId: payload.employeeId ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ttlHours}h`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role as UserRole,
      employeeId:
        typeof payload.employeeId === "string" ? payload.employeeId : null,
    };
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function setSessionCookie(
  token: string,
  isHttps = false
): Promise<void> {
  const cookieStore = await cookies();
  const ttlHours = getEnv().sessionTtlHours;
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: ttlHours * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
