import { describe, it, expect, vi, afterEach } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { signSessionToken, verifySessionToken } from "@/lib/auth/session";
import { canApproveRequest, hasPermission } from "@/lib/auth/rbac";
import { computeDeterministicFallback } from "@/lib/risk/client";
import { getEnv } from "@/config/env";

describe("Provisio Authentication & RBAC Unit Tests", () => {
  it("hashes and verifies passwords with timing-safe scrypt", () => {
    const hash = hashPassword("Enterprise@2026!");
    expect(hash).toContain(":");
    expect(verifyPassword("Enterprise@2026!", hash)).toBe(true);
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const token = await signSessionToken({
      userId: "user-1",
      email: "admin@provisio.io",
      name: "Admin",
      role: "ADMIN",
      employeeId: "emp-1",
    });
    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.email).toBe("admin@provisio.io");
    expect(verified?.role).toBe("ADMIN");
  });

  it("enforces RBAC role boundaries", () => {
    expect(hasPermission("ADMIN", "users:manage")).toBe(true);
    expect(hasPermission("HR", "lifecycle:joiner")).toBe(true);
    expect(hasPermission("HR", "lifecycle:leaver")).toBe(true);
    expect(hasPermission("HR", "connectors:manage")).toBe(false);
    expect(hasPermission("EMPLOYEE", "approvals:decide")).toBe(false);
    expect(hasPermission("SECURITY_ANALYST", "risk:analyze")).toBe(true);
  });

  it("enforces maker-checker invariant: blocks self-approval by requester or subject", () => {
    const session = {
      userId: "u-mgr",
      email: "mgr@provisio.io",
      name: "Manager",
      role: "MANAGER" as const,
      employeeId: "emp-mgr",
    };

    const selfRequester = canApproveRequest(session, {
      requesterId: "u-mgr",
      subjectEmployeeId: "emp-other",
    });
    expect(selfRequester.allowed).toBe(false);
    expect(selfRequester.reason).toContain("Maker-checker");

    const selfSubject = canApproveRequest(session, {
      requesterId: "u-hr",
      subjectEmployeeId: "emp-mgr",
    });
    expect(selfSubject.allowed).toBe(false);
    expect(selfSubject.reason).toContain("Maker-checker");

    const validApproval = canApproveRequest(session, {
      requesterId: "u-hr",
      subjectEmployeeId: "emp-other",
    });
    expect(validApproval.allowed).toBe(true);
  });

  it("detects unusual peer-group privileges and generates role-mining suggestions", () => {
    const analysis = computeDeterministicFallback([
      {
        employee_id: "1",
        employee_name: "Eng One",
        department: "Engineering",
        position: "Software Engineer",
        entitlements: [
          { code: "MAIL", name: "Mail", sensitivity: "LOW", app_name: "Mail", is_desired: true },
          { code: "REPO", name: "Repo", sensitivity: "MEDIUM", app_name: "Workspace", is_desired: true },
        ],
      },
      {
        employee_id: "2",
        employee_name: "Eng Two",
        department: "Engineering",
        position: "Software Engineer",
        entitlements: [
          { code: "MAIL", name: "Mail", sensitivity: "LOW", app_name: "Mail", is_desired: true },
          { code: "REPO", name: "Repo", sensitivity: "MEDIUM", app_name: "Workspace", is_desired: true },
        ],
      },
      {
        employee_id: "3",
        employee_name: "Eng Three",
        department: "Engineering",
        position: "Software Engineer",
        entitlements: [
          { code: "MAIL", name: "Mail", sensitivity: "LOW", app_name: "Mail", is_desired: true },
          { code: "REPO", name: "Repo", sensitivity: "MEDIUM", app_name: "Workspace", is_desired: true },
          { code: "CRM_ADMIN", name: "CRM Admin", sensitivity: "CRITICAL", app_name: "CRM", is_desired: false },
        ],
      },
    ]);

    expect(analysis.findings.length).toBeGreaterThanOrEqual(1);
    const crmFinding = analysis.findings.find((f) => f.entitlement_code === "CRM_ADMIN");
    expect(crmFinding).toBeDefined();
    expect(crmFinding!.risk_score).toBeGreaterThanOrEqual(75);
    expect(analysis.role_mining_suggestions.length).toBe(1);
    expect(analysis.role_mining_suggestions[0].core_entitlements.length).toBe(2);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed in production when AUTH_SECRET is missing and handles Vercel ML fallback", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_SECRET", "");
    vi.stubEnv("NEXT_PHASE", "");
    expect(() => getEnv()).toThrow(/AUTH_SECRET/);

    vi.stubEnv("AUTH_SECRET", "prod-secret-value-at-least-32-chars");
    vi.stubEnv("HRIS_WEBHOOK_SECRET", "prod-webhook-secret");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("ML_SERVICE_URL", "");
    const env = getEnv();
    expect(env.mlServiceUrl).toBe("");
  });
});
