"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BrainCircuit, Sparkles, ShieldAlert, Check, Trash2, RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface RiskFindingItem {
  id: string;
  riskScore: number;
  mlAnomalyScore: number;
  ruleScore: number;
  severity: string;
  reason: string;
  peerSupportPct: number;
  status: string;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department: { name: string };
    position: { title: string };
  };
  entitlement: {
    code: string;
    name: string;
    app: { name: string };
  };
}

interface RoleMiningItem {
  department: string;
  position: string;
  suggested_bundle_name: string;
  peer_count: number;
  confidence: number;
  core_entitlements: Array<{
    code: string;
    name: string;
    sensitivity: string;
    adoption_pct: number;
  }>;
  outlier_entitlements: Array<{
    code: string;
    name: string;
    sensitivity: string;
    adoption_pct: number;
  }>;
}

export default function RiskIntelligencePage() {
  const { toast } = useToast();
  const [findings, setFindings] = useState<RiskFindingItem[]>([]);
  const [suggestions, setSuggestions] = useState<RoleMiningItem[]>([]);
  const [mlMeta, setMlMeta] = useState<{
    source: string;
    model: string;
    analyzedEmployees: number;
    advisoryNotice: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/risk");
      const json = await res.json();
      if (res.ok) {
        setFindings(json.data.findings || []);
        setSuggestions(json.data.roleMiningSuggestions || []);
        setMlMeta(json.data.mlMetadata || null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRunScan = async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/risk/analyze", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "ML scan failed", description: json.error });
        return;
      }
      toast({
        type: "success",
        title: "Risk Intelligence scan complete",
        description: `Engine: ${json.data.source} (${json.data.findings.length} findings)`,
      });
      load();
    } finally {
      setScanning(false);
    }
  };

  const handleRemediate = async (
    id: string,
    payload: { status: "ACKNOWLEDGED" | "RESOLVED"; revokeGrant?: boolean }
  ) => {
    const res = await fetch(`/api/risk/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast({
        type: "success",
        title: payload.revokeGrant
          ? "Risk remediated & access grant revoked"
          : "Finding status updated",
      });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            AI/ML Risk Intelligence
          </h1>
          <p className="text-sm text-zinc-500">
            Peer-group anomaly detection (scikit-learn IsolationForest) and
            advisory role-mining suggestions.
          </p>
        </div>
        <Button onClick={handleRunScan} disabled={scanning}>
          <RefreshCw className={`h-4 w-4 ${scanning ? "animate-spin" : ""}`} />
          {scanning ? "Analyzing..." : "Run ML Risk Scan"}
        </Button>
      </div>

      {mlMeta && (
        <Card className="p-4 border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <BrainCircuit className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold">
                Engine: {mlMeta.model} · Source:{" "}
                <span className="font-mono">{mlMeta.source}</span> · Analyzed{" "}
                {mlMeta.analyzedEmployees} identities
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {mlMeta.advisoryNotice}
              </p>
            </div>
          </div>
          <Badge variant="info">Advisory Only</Badge>
        </Card>
      )}

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          {/* Risk Findings */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-orange-600" />
              Unusual &amp; Excess Access Findings ({findings.length})
            </h2>
            <div className="space-y-3">
              {findings.map((f) => (
                <div
                  key={f.id}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">
                        {f.employee.firstName} {f.employee.lastName}
                      </span>
                      <Badge variant={statusBadgeVariant(f.severity)}>
                        Score: {f.riskScore}/100 ({f.severity})
                      </Badge>
                      <Badge variant={statusBadgeVariant(f.status)}>{f.status}</Badge>
                      <span className="text-xs font-mono text-zinc-500">
                        ML: {f.mlAnomalyScore} · Rule: {f.ruleScore} · Peer Support:{" "}
                        {f.peerSupportPct}%
                      </span>
                    </div>
                    <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      {f.entitlement.name} ({f.entitlement.code} · {f.entitlement.app.name})
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {f.reason}
                    </p>
                  </div>

                  {f.status === "OPEN" && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleRemediate(f.id, { status: "ACKNOWLEDGED" })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Acknowledge
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          handleRemediate(f.id, {
                            status: "RESOLVED",
                            revokeGrant: true,
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke Access
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {/* Role-Mining Suggestions */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-600" />
              Role-Mining Policy Suggestions ({suggestions.length})
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {suggestions.map((s) => (
                <div
                  key={`${s.department}-${s.position}`}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold">
                        {s.suggested_bundle_name}
                      </h3>
                      <p className="text-xs text-zinc-500">
                        Peer group size: {s.peer_count} · Confidence:{" "}
                        {Math.round(s.confidence * 100)}%
                      </p>
                    </div>
                    <Badge variant="purple">Role Mining</Badge>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-zinc-500 mb-1.5">
                      Recommended Core Bundle (&ge;60% peer adoption)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {s.core_entitlements.map((c) => (
                        <Badge key={c.code} variant="success">
                          {c.code} ({c.adoption_pct}%)
                        </Badge>
                      ))}
                    </div>
                  </div>
                  {s.outlier_entitlements.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-zinc-500 mb-1.5">
                        Outliers to Review / Prune (&le;35% adoption)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {s.outlier_entitlements.map((o) => (
                          <Badge key={o.code} variant="warning">
                            {o.code} ({o.adoption_pct}%)
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
