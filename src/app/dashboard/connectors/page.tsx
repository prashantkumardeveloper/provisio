"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plug, AlertTriangle, Clock, RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

interface ConnectorApp {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  scimBaseUrl: string;
  isMock: boolean;
  healthStatus: string;
  simulateFailure: boolean;
  simulateSlowMs: number;
  _count: { accounts: number; entitlements: number; connectorRuns: number };
}

interface ConnectorRunItem {
  id: string;
  operation: string;
  status: string;
  httpStatus: number | null;
  durationMs: number;
  attempt: number;
  errorMessage: string | null;
  createdAt: string;
  app: { name: string; slug: string };
  employee: { firstName: string; lastName: string; employeeCode: string } | null;
}

export default function ConnectorsPage() {
  const { toast } = useToast();
  const [apps, setApps] = useState<ConnectorApp[]>([]);
  const [runs, setRuns] = useState<ConnectorRunItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [scimProbe, setScimProbe] = useState<{ slug: string; status: number; body: unknown } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/connectors");
      const json = await res.json();
      if (res.ok) {
        setApps(json.data.apps || []);
        setRuns(json.data.recentRuns || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateSimulation = async (
    slug: string,
    payload: { simulateFailure?: boolean; simulateSlowMs?: number }
  ) => {
    const res = await fetch(`/api/connectors/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Update failed", description: json.error });
      return;
    }
    toast({
      type: "info",
      title: `${slug} simulation updated`,
      description: `Health: ${json.data.healthStatus}`,
    });
    load();
  };

  const testScimEndpoint = async (slug: string) => {
    const res = await fetch(`/api/scim/v2/${slug}/Users`);
    const body = await res.json();
    setScimProbe({ slug, status: res.status, body });
    toast({
      type: res.ok ? "success" : "error",
      title: `SCIM GET /Users (${slug}) -> HTTP ${res.status}`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            SCIM 2.0 Connectors (Simulated SaaS)
          </h1>
          <p className="text-sm text-zinc-500">
            Mock SCIM 2.0 enterprise applications with health checks, failure
            injection, and latency simulation.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Telemetry
        </Button>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {apps.map((app) => (
              <Card key={app.id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Plug className="h-4 w-4 text-blue-600" />
                      <h3 className="font-semibold">{app.name}</h3>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">{app.category}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge variant={statusBadgeVariant(app.healthStatus)}>
                      {app.healthStatus}
                    </Badge>
                    <Badge variant="neutral">MOCK SCIM 2.0</Badge>
                  </div>
                </div>

                <p className="text-xs text-zinc-500">{app.description}</p>
                <p className="text-[11px] font-mono text-zinc-400">
                  Endpoint: {app.scimBaseUrl}/Users
                </p>

                <div className="grid grid-cols-3 gap-2 text-center rounded-lg bg-zinc-50 dark:bg-zinc-900 p-2.5 text-xs">
                  <div>
                    <p className="text-zinc-500">Active</p>
                    <p className="font-semibold">{app._count.accounts}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Scopes</p>
                    <p className="font-semibold">{app._count.entitlements}</p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Runs</p>
                    <p className="font-semibold">{app._count.connectorRuns}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    variant={app.simulateFailure ? "danger" : "outline"}
                    onClick={() =>
                      updateSimulation(app.slug, {
                        simulateFailure: !app.simulateFailure,
                      })
                    }
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {app.simulateFailure ? "Disable Failure Mode" : "Simulate 503 Failure"}
                  </Button>
                  <Button
                    size="sm"
                    variant={app.simulateSlowMs > 0 ? "secondary" : "outline"}
                    onClick={() =>
                      updateSimulation(app.slug, {
                        simulateSlowMs: app.simulateSlowMs > 0 ? 0 : 1500,
                      })
                    }
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {app.simulateSlowMs > 0 ? "Disable Latency" : "Simulate 1.5s Slow"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => testScimEndpoint(app.slug)}
                  >
                    Test SCIM Endpoint
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {scimProbe && (
            <Card className="p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold font-mono">
                  Live SCIM 2.0 Response: GET /api/scim/v2/{scimProbe.slug}/Users (HTTP {scimProbe.status})
                </h3>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setScimProbe(null)}
                >
                  Close
                </Button>
              </div>
              <pre className="text-[11px] font-mono bg-zinc-950 text-zinc-100 p-3 rounded-lg overflow-x-auto max-h-60">
                {JSON.stringify(scimProbe.body, null, 2)}
              </pre>
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <h2 className="text-sm font-semibold">
                SCIM 2.0 Request &amp; Response Execution Logs
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="text-left font-medium px-4 py-2.5">App</th>
                    <th className="text-left font-medium px-4 py-2.5">Operation</th>
                    <th className="text-left font-medium px-4 py-2.5">Employee</th>
                    <th className="text-left font-medium px-4 py-2.5">Status</th>
                    <th className="text-left font-medium px-4 py-2.5">HTTP / Latency</th>
                    <th className="text-left font-medium px-4 py-2.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {runs.map((run) => (
                    <tr key={run.id}>
                      <td className="px-4 py-2.5 text-xs font-medium">{run.app.name}</td>
                      <td className="px-4 py-2.5 text-xs font-mono">{run.operation}</td>
                      <td className="px-4 py-2.5 text-xs">
                        {run.employee
                          ? `${run.employee.firstName} ${run.employee.lastName} (${run.employee.employeeCode})`
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={statusBadgeVariant(run.status)}>{run.status}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-xs font-mono">
                        {run.httpStatus || "—"} · {run.durationMs}ms
                      </td>
                      <td className="px-4 py-2.5 text-xs text-zinc-500">
                        {formatDateTime(run.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
