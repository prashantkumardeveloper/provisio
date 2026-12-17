import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getSessionFromCookies, type SessionPayload } from "@/lib/auth/session";
import { hasPermission, type Permission } from "@/lib/auth/rbac";

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function apiCreated<T>(data: T) {
  return NextResponse.json({ success: true, data }, { status: 201 });
}

export function apiError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      success: false,
      error: message,
      ...(details !== undefined ? { details } : {}),
    },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return apiError("Validation failed", 400, err.flatten());
  }
  if (err instanceof HttpError) {
    return apiError(err.message, err.status, err.details);
  }
  console.error("[Provisio API Error]", err);
  const message =
    err instanceof Error ? err.message : "Internal server error";
  return apiError(message, 500);
}

export class HttpError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSessionFromCookies();
  if (!session) {
    throw new HttpError("Authentication required", 401);
  }
  return session;
}

export async function requirePermission(
  permission: Permission
): Promise<SessionPayload> {
  const session = await requireSession();
  if (!hasPermission(session.role, permission)) {
    throw new HttpError(
      `Forbidden: role ${session.role} lacks ${permission}`,
      403
    );
  }
  return session;
}

export function parsePagination(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get("page") || "1"));
  const pageSize = Math.min(
    100,
    Math.max(1, Number(searchParams.get("pageSize") || "20"))
  );
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
