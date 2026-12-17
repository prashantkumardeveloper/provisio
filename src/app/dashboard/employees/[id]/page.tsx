"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldAlert, CheckCircle2, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

interface EmployeeDetailPayload {
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    email: string;
    status: string;
    department: string;
    position: string;
  };
  summary: {
    desiredCount: number;
    actualCount: number;
    matchedCount: number;
    missingCount: number;
    excessCount: number;
    pendingRevocationCount: number;
    expiringSoonCount: number;
  };
  desired: Array<{
    entitlementId: string;
    code: string;
    name: string;
    sensitivity: string;
    appName: string;
    roleName: string;
  }>;
  actual: Array<{
    id: string;
    status: string;
    source: string;
    grantedAt: string;
    expiresAt: string | null;
    entitlement: {
      id: string;
      code: string;
      name: string;
      sensitivity: string;
      app: { name: string };
    };
  }>;
  excess: Array<{ id: string; entitlementId: string }>;
  appAccounts: Array<{
    id: string;
    externalId: string;
    username: string;
    status: string;
    groups: string[];
    app: { name: string; slug: string };
  }>;
  workflows: Array<{
    id: string;
    type: string;
    status: string;
    summary: string;
    createdAt: string;
    errorMessage: string | null;
  }>;
  riskFindings: Array<{
    id: string;
    riskScore: number;
    severity: string;
    reason: string;
    status: string;
    entitlement: { code: string; name: string };
  }>;
  auditEvents: Array<{
    id: string;
    action: string;
    severity: string;
    actorEmail: string;
    createdAt: string;
  }>;
}

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const [data, setData] = useState<EmployeeDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/employees/${id}`);
      const json = await res.json();
      if (res.ok) setData(json.data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRevokeGrant = async (grantId: string) => {
    const res = await fetch(`/api/access-grants/${grantId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ type: "success", title: "Access grant revoked" });
      load();
    } else {
      const json = await res.json();
      toast({ type: "error", title: "Revoke failed", description: json.error });
    }
  };

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (!data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-zinc-500">Employee record not found.</p>
      </Card>
    );
  }

  const excessSet = new Set(data.excess.map((e) => e.id));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/employees">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {data.employee.firstName} {data.employee.lastName}
            </h1>
            <Badge variant={statusBadgeVariant(data.employee.status)}>
              {data.employee.status}
            </Badge>
          </div>
          <p className="text-sm text-zinc-500">
            <span className="font-mono">{data.employee.employeeCode}</span> ·{" "}
            {data.employee.department} · {data.employee.position} ·{" "}
            {data.employee.email}
          </p>
        </div>
      </div>

      {/* Desired vs Actual Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Desired Entitlements</p>
          <p className="mt-1 text-2xl font-semibold">{data.summary.desiredCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Actual Active Grants</p>
          <p className="mt-1 text-2xl font-semibold">{data.summary.actualCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Excess Access Drift</p>
          <p className="mt-1 text-2xl font-semibold text-orange-600">
            {data.summary.excessCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-zinc-500">Pending Revocation</p>
          <p className="mt-1 text-2xl font-semibold text-amber-600">
            {data.summary.pendingRevocationCount}
          </p>
        </Card>
      </div>

      {/* Desired vs Actual Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Desired Access (Role &amp; Policy Baseline)
          </h2>
          <div className="mt-4 space-y-2.5">
            {data.desired.map((d) => (
              <div
                key={d.entitlementId}
                className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 p-3"
              >
                <div>
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-zinc-500">
                    {d.appName} · <span className="font-mono">{d.code}</span> · via{" "}
                    {d.roleName}
                  </p>
                </div>
                <Badge variant={statusBadgeVariant(d.sensitivity)}>
                  {d.sensitivity}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-blue-600" />
            Actual Access Grants (Provisioned State)
          </h2>
          <div className="mt-4 space-y-2.5">
            {data.actual.length === 0 ? (
              <p className="text-xs text-zinc-500">No active access grants.</p>
            ) : (
              data.actual.map((g) => {
                const isExcess = excessSet.has(g.id);
                return (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium">{g.entitlement.name}</p>
                        {isExcess && <Badge variant="danger">EXCESS DRIFT</Badge>}
                        <Badge variant={statusBadgeVariant(g.status)}>
                          {g.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {g.entitlement.app.name} ·{" "}
                        <span className="font-mono">{g.entitlement.code}</span> ·{" "}
                        {g.source}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRevokeGrant(g.id)}
                      title="Revoke access grant"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Connected SCIM Accounts & Workflows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Connected SCIM App Accounts</h2>
          <div className="mt-4 space-y-2.5">
            {data.appAccounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 p-3"
              >
                <div>
                  <p className="text-sm font-medium">{acc.app.name}</p>
                  <p className="text-xs text-zinc-500 font-mono">
                    {acc.externalId} · groups: [{acc.groups.join(", ") || "none"}]
                  </p>
                </div>
                <Badge variant={statusBadgeVariant(acc.status)}>
                  {acc.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Lifecycle Workflows</h2>
          <div className="mt-4 space-y-2.5">
            {data.workflows.map((wf) => (
              <div
                key={wf.id}
                className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3"
              >
                <div className="flex items-center justify-between">
                  <Badge variant={statusBadgeVariant(wf.type)}>{wf.type}</Badge>
                  <Badge variant={statusBadgeVariant(wf.status)}>{wf.status}</Badge>
                </div>
                <p className="mt-1.5 text-xs font-medium">{wf.summary}</p>
                {wf.errorMessage && (
                  <p className="mt-1 text-xs text-red-600">{wf.errorMessage}</p>
                )}
                <p className="mt-1 text-[11px] text-zinc-400">
                  {formatDateTime(wf.createdAt)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Risk Findings & Audit Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">AI/ML Risk Findings</h2>
          <div className="mt-4 space-y-2.5">
            {data.riskFindings.length === 0 ? (
              <p className="text-xs text-zinc-500">No risk anomalies detected.</p>
            ) : (
              data.riskFindings.map((rf) => (
                <div
                  key={rf.id}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {rf.entitlement.name} ({rf.entitlement.code})
                    </span>
                    <Badge variant={statusBadgeVariant(rf.severity)}>
                      Score {rf.riskScore} · {rf.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">{rf.reason}</p>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Employee Audit Events</h2>
          <div className="mt-4 space-y-2 max-h-72 overflow-y-auto">
            {data.auditEvents.length === 0 ? (
              <p className="text-xs text-zinc-500">No audit events recorded.</p>
            ) : (
              data.auditEvents.map((ae) => (
                <div
                  key={ae.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 p-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono font-medium">{ae.action}</p>
                    <p className="text-zinc-500">by {ae.actorEmail}</p>
                  </div>
                  <div className="text-right">
                    <Badge variant={statusBadgeVariant(ae.severity)}>
                      {ae.severity}
                    </Badge>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      {formatDateTime(ae.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
