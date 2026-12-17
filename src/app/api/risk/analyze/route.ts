import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { runRiskIntelligenceScan } from "@/lib/risk/client";
import { recordAuditEvent } from "@/lib/audit";

export async function POST() {
  try {
    const session = await requirePermission("risk:analyze");
    const analysis = await runRiskIntelligenceScan();

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "RISK_INTELLIGENCE_SCAN_EXECUTED",
      entityType: "RiskFinding",
      entityId: "batch-scan",
      details: {
        source: analysis.source,
        model: analysis.model,
        findingsCount: analysis.findings.length,
        roleSuggestionsCount: analysis.role_mining_suggestions.length,
      },
    });

    return apiOk(analysis);
  } catch (err) {
    return handleApiError(err);
  }
}
