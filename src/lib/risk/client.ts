import { prisma } from "@/lib/db";
import { getEnv } from "@/config/env";
import { getEmployeeAccessComparison } from "@/lib/access/service";
import type { SensitivityLevel } from "@prisma/client";

export interface MlRiskFinding {
  employee_id: string;
  employee_name: string;
  department: string;
  position: string;
  entitlement_code: string;
  entitlement_name: string;
  sensitivity: SensitivityLevel;
  risk_score: number;
  ml_anomaly_score: number;
  rule_score: number;
  peer_support_pct: number;
  peer_count: number;
  peers_with_access: number;
  reason: string;
}

export interface MlRoleMiningSuggestion {
  department: string;
  position: string;
  suggested_bundle_name: string;
  peer_count: number;
  core_entitlements: Array<{
    code: string;
    name: string;
    sensitivity: string;
    adoption_pct: number;
    holder_count: number;
  }>;
  outlier_entitlements: Array<{
    code: string;
    name: string;
    sensitivity: string;
    adoption_pct: number;
    holder_count: number;
  }>;
  confidence: number;
}

export interface RiskAnalysisPayload {
  source: "python-ml-service" | "deterministic-fallback";
  model: string;
  analyzed_employees: number;
  findings: MlRiskFinding[];
  role_mining_suggestions: MlRoleMiningSuggestion[];
  advisory_notice: string;
}

export async function runRiskIntelligenceScan(): Promise<RiskAnalysisPayload> {
  const employees = await prisma.employee.findMany({
    where: { status: { in: ["ACTIVE", "TRANSFERRING", "OFFBOARDING"] } },
    include: {
      department: true,
      position: true,
      accessGrants: {
        where: { status: { in: ["ACTIVE", "PENDING_REVOCATION"] } },
        include: { entitlement: { include: { app: true } } },
      },
    },
  });

  // Compute desired entitlement sets per employee so ML service knows access drift
  const desiredByEmp = new Map<string, Set<string>>();
  for (const emp of employees) {
    const cmp = await getEmployeeAccessComparison(emp.id);
    desiredByEmp.set(
      emp.id,
      new Set(cmp?.desired.map((d) => d.code) ?? [])
    );
  }

  const requestBody = {
    employees: employees.map((emp) => {
      const desiredCodes = desiredByEmp.get(emp.id) ?? new Set<string>();
      return {
        employee_id: emp.id,
        employee_name: `${emp.firstName} ${emp.lastName}`,
        department: emp.department.name,
        position: emp.position.title,
        entitlements: emp.accessGrants.map((g) => ({
          code: g.entitlement.code,
          name: g.entitlement.name,
          sensitivity: g.entitlement.sensitivity,
          app_name: g.entitlement.app.name,
          is_desired: desiredCodes.has(g.entitlement.code),
        })),
      };
    }),
  };

  const env = getEnv();
  let result: RiskAnalysisPayload | null = null;

  if (env.mlServiceUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), env.mlServiceTimeoutMs);
      const res = await fetch(`${env.mlServiceUrl}/analyze/risk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        result = {
          source: "python-ml-service",
          model: data.model,
          analyzed_employees: data.analyzed_employees,
          findings: data.findings,
          role_mining_suggestions: data.role_mining_suggestions,
          advisory_notice: data.advisory_notice,
        };
      }
    } catch {
      // Fall back cleanly to deterministic peer-group scoring if Python service is unavailable
    }
  }

  if (!result) {
    result = computeDeterministicFallback(requestBody.employees);
  }

  // Persist findings into RiskFinding table
  const entitlementByCode = new Map(
    (await prisma.entitlement.findMany()).map((e) => [e.code, e])
  );

  for (const f of result.findings) {
    const ent = entitlementByCode.get(f.entitlement_code);
    if (!ent) continue;

    const grant = await prisma.accessGrant.findFirst({
      where: {
        employeeId: f.employee_id,
        entitlementId: ent.id,
        status: { in: ["ACTIVE", "PENDING_REVOCATION"] },
      },
    });

    await prisma.riskFinding.upsert({
      where: {
        employeeId_entitlementId: {
          employeeId: f.employee_id,
          entitlementId: ent.id,
        },
      },
      update: {
        accessGrantId: grant?.id ?? null,
        riskScore: f.risk_score,
        mlAnomalyScore: f.ml_anomaly_score,
        ruleScore: f.rule_score,
        severity: f.sensitivity,
        reason: f.reason,
        peerSupportPct: f.peer_support_pct,
        status: "OPEN",
        resolvedAt: null,
      },
      create: {
        employeeId: f.employee_id,
        entitlementId: ent.id,
        accessGrantId: grant?.id ?? null,
        riskScore: f.risk_score,
        mlAnomalyScore: f.ml_anomaly_score,
        ruleScore: f.rule_score,
        severity: f.sensitivity,
        reason: f.reason,
        peerSupportPct: f.peer_support_pct,
        status: "OPEN",
      },
    });
  }

  return result;
}

export function computeDeterministicFallback(
  employees: Array<{
    employee_id: string;
    employee_name: string;
    department: string;
    position: string;
    entitlements: Array<{
      code: string;
      name: string;
      sensitivity: SensitivityLevel;
      app_name: string;
      is_desired: boolean;
    }>;
  }>
): RiskAnalysisPayload {
  const weights: Record<SensitivityLevel, number> = {
    LOW: 10,
    MEDIUM: 25,
    HIGH: 45,
    CRITICAL: 65,
  };

  const groups = new Map<string, typeof employees>();
  for (const emp of employees) {
    const key = `${emp.department}::${emp.position}`;
    const arr = groups.get(key) ?? [];
    arr.push(emp);
    groups.set(key, arr);
  }

  const findings: MlRiskFinding[] = [];
  const suggestions: MlRoleMiningSuggestion[] = [];

  for (const [key, peers] of groups.entries()) {
    const [department, position] = key.split("::");
    const counts = new Map<string, number>();
    const meta = new Map<
      string,
      { name: string; sensitivity: SensitivityLevel }
    >();

    for (const p of peers) {
      for (const ent of p.entitlements) {
        counts.set(ent.code, (counts.get(ent.code) ?? 0) + 1);
        meta.set(ent.code, { name: ent.name, sensitivity: ent.sensitivity });
      }
    }

    for (const emp of peers) {
      for (const ent of emp.entitlements) {
        const holders = counts.get(ent.code) ?? 1;
        const pct = Math.round((holders / Math.max(peers.length, 1)) * 1000) / 10;
        const unusual = peers.length >= 2 && pct < 40;
        if (!unusual && ent.is_desired) continue;

        const rarityBonus = pct <= 20 ? 30 : pct < 40 ? 18 : 5;
        const driftBonus = ent.is_desired ? 0 : 15;
        const ruleScore = Math.min(
          100,
          weights[ent.sensitivity] + rarityBonus + driftBonus
        );
        const mlScore = Math.round((1 - holders / Math.max(peers.length, 1)) * 100) / 100;
        const combined = Math.min(100, Math.round(0.65 * ruleScore + 0.35 * (mlScore * 100)));

        findings.push({
          employee_id: emp.employee_id,
          employee_name: emp.employee_name,
          department,
          position,
          entitlement_code: ent.code,
          entitlement_name: ent.name,
          sensitivity: ent.sensitivity,
          risk_score: combined,
          ml_anomaly_score: mlScore,
          rule_score: ruleScore,
          peer_support_pct: pct,
          peer_count: peers.length,
          peers_with_access: holders,
          reason: `Only ${holders} of ${peers.length} peers (${pct}%) in ${position} (${department}) hold '${ent.name}'. ${
            ent.is_desired ? "" : "Outside desired role-policy baseline (access drift)."
          }`.trim(),
        });
      }
    }

    if (peers.length >= 2) {
      const core: MlRoleMiningSuggestion["core_entitlements"] = [];
      const outliers: MlRoleMiningSuggestion["outlier_entitlements"] = [];
      for (const [code, holderCount] of counts.entries()) {
        const pct = Math.round((holderCount / peers.length) * 1000) / 10;
        const info = meta.get(code)!;
        const item = {
          code,
          name: info.name,
          sensitivity: info.sensitivity,
          adoption_pct: pct,
          holder_count: holderCount,
        };
        if (pct >= 60) core.push(item);
        else if (pct <= 35) outliers.push(item);
      }
      if (core.length > 0) {
        suggestions.push({
          department,
          position,
          suggested_bundle_name: `${department} · ${position} Baseline Policy`,
          peer_count: peers.length,
          core_entitlements: core,
          outlier_entitlements: outliers,
          confidence: 0.85,
        });
      }
    }
  }

  findings.sort((a, b) => b.risk_score - a.risk_score);

  return {
    source: "deterministic-fallback",
    model: "PeerGroupRuleEngine-Fallback-v1",
    analyzed_employees: employees.length,
    findings,
    role_mining_suggestions: suggestions,
    advisory_notice:
      "AI/ML scores and role-mining suggestions are advisory only. Deterministic security policies govern all access decisions.",
  };
}
