import type { UserRole } from "@prisma/client";
import type { SessionPayload } from "./session";

export type Permission =
  | "dashboard:read"
  | "employees:read"
  | "employees:write"
  | "lifecycle:joiner"
  | "lifecycle:mover"
  | "lifecycle:leaver"
  | "access:read"
  | "access:manage"
  | "approvals:read"
  | "approvals:decide"
  | "workflows:read"
  | "workflows:retry"
  | "connectors:read"
  | "connectors:manage"
  | "reviews:read"
  | "reviews:manage"
  | "reviews:decide"
  | "risk:read"
  | "risk:analyze"
  | "audit:read"
  | "audit:export"
  | "users:manage";

const ROLE_PERMISSIONS: Record<UserRole, Set<Permission>> = {
  ADMIN: new Set<Permission>([
    "dashboard:read",
    "employees:read",
    "employees:write",
    "lifecycle:joiner",
    "lifecycle:mover",
    "lifecycle:leaver",
    "access:read",
    "access:manage",
    "approvals:read",
    "approvals:decide",
    "workflows:read",
    "workflows:retry",
    "connectors:read",
    "connectors:manage",
    "reviews:read",
    "reviews:manage",
    "reviews:decide",
    "risk:read",
    "risk:analyze",
    "audit:read",
    "audit:export",
    "users:manage",
  ]),
  HR: new Set<Permission>([
    "dashboard:read",
    "employees:read",
    "employees:write",
    "lifecycle:joiner",
    "lifecycle:mover",
    "lifecycle:leaver",
    "access:read",
    "approvals:read",
    "workflows:read",
    "reviews:read",
    "audit:read",
  ]),
  MANAGER: new Set<Permission>([
    "dashboard:read",
    "employees:read",
    "lifecycle:mover",
    "access:read",
    "approvals:read",
    "approvals:decide",
    "workflows:read",
    "reviews:read",
    "reviews:decide",
    "risk:read",
  ]),
  SECURITY_ANALYST: new Set<Permission>([
    "dashboard:read",
    "employees:read",
    "access:read",
    "access:manage",
    "approvals:read",
    "approvals:decide",
    "workflows:read",
    "workflows:retry",
    "connectors:read",
    "connectors:manage",
    "reviews:read",
    "reviews:manage",
    "reviews:decide",
    "risk:read",
    "risk:analyze",
    "audit:read",
    "audit:export",
  ]),
  EMPLOYEE: new Set<Permission>([
    "dashboard:read",
    "employees:read",
    "access:read",
    "approvals:read",
    "workflows:read",
  ]),
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function getRolePermissions(role: UserRole): Permission[] {
  return Array.from(ROLE_PERMISSIONS[role] ?? []);
}

/**
 * Maker-checker invariant:
 * A user cannot approve an access/workflow request if they initiated it OR if they are the subject employee.
 */
export function canApproveRequest(
  session: SessionPayload,
  params: {
    requesterId?: string | null;
    subjectEmployeeId?: string | null;
  }
): { allowed: boolean; reason?: string } {
  if (!hasPermission(session.role, "approvals:decide")) {
    return {
      allowed: false,
      reason: `Role ${session.role} is not permitted to decide approvals.`,
    };
  }
  if (params.requesterId && params.requesterId === session.userId) {
    return {
      allowed: false,
      reason:
        "Maker-checker violation: users cannot approve access requests they initiated.",
    };
  }
  if (
    params.subjectEmployeeId &&
    session.employeeId &&
    params.subjectEmployeeId === session.employeeId
  ) {
    return {
      allowed: false,
      reason:
        "Maker-checker violation: users cannot approve sensitive access requests for themselves.",
    };
  }
  return { allowed: true };
}
