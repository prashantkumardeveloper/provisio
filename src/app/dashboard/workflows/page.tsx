"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCcw, ClockAlert, CheckCircle2, XCircle, Circle } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Select,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

interface WorkflowRow {
  id: string;
  idempotencyKey: string;
  type: string;
  status: string;
  summary: string;
  retryCount: number;
  deadlineAt: string | null;
  escalatedAt: string | null;
  escalationReason: string | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department: { name: string };
  };
  steps: Array<{
    id: string;
    stepOrder: number;
    name: string;
    stepType: string;
    status: string;
    errorMessage: string | null;
  }>;
}

function WorkflowsContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [workflows, setWorkflows] = useState<WorkflowRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState(searchParams.get("type") || "");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (typeFilter) qs.set("type", typeFilter);
      if (statusFilter) qs.set("status", statusFilter);
      const res = await fetch(`/api/workflows?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) setWorkflows(json.data.workflows || []);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRetry = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/workflows/${id}/retry`, { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Retry failed", description: json.error });
        return;
      }
      const nextStatus = json.data.workflow.status;
      toast({
        type: nextStatus === "COMPLETED" ? "success" : "info",
        title: `Workflow retry finished (${nextStatus})`,
        description: json.data.workflow.errorMessage || "Execution completed cleanly.",
      });
      load();
    } finally {
      setBusyId(null);
    }
  };

  const handleScanDeadlines = async () => {
    const res = await fetch("/api/workflows/scan-deadlines", { method: "POST" });
    const json = await res.json();
    if (res.ok) {
      toast({
        type: "info",
        title: "Deadline SLA scan complete",
        description: `${json.data.escalatedCount} overdue workflow(s) escalated.`,
      });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Durable Workflow Engine
          </h1>
          <p className="text-sm text-zinc-500">
            PostgreSQL-backed Joiner, Mover &amp; Leaver state machine with
            idempotency, retries, and SLA escalations.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleScanDeadlines}>
          <ClockAlert className="h-4 w-4" />
          Scan Overdue Deadlines
        </Button>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <Select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="sm:w-48"
        >
          <option value="">All Workflow Types</option>
          <option value="JOINER">JOINER</option>
          <option value="MOVER">MOVER</option>
          <option value="LEAVER">LEAVER</option>
          <option value="ACCESS_REQUEST">ACCESS_REQUEST</option>
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-52"
        >
          <option value="">All States</option>
          <option value="PENDING">PENDING</option>
          <option value="IN_PROGRESS">IN_PROGRESS</option>
          <option value="AWAITING_APPROVAL">AWAITING_APPROVAL</option>
          <option value="PROVISIONING">PROVISIONING</option>
          <option value="VERIFYING">VERIFYING</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="FAILED">FAILED</option>
        </Select>
      </Card>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {workflows.map((wf) => (
            <Card key={wf.id} className="p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={statusBadgeVariant(wf.type)}>{wf.type}</Badge>
                    <Badge variant={statusBadgeVariant(wf.status)}>{wf.status}</Badge>
                    {wf.escalatedAt && <Badge variant="danger">ESCALATED</Badge>}
                    <span className="text-xs font-mono text-zinc-400">
                      key: {wf.idempotencyKey}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold">{wf.summary}</h3>
                  <p className="text-xs text-zinc-500">
                    {wf.employee.firstName} {wf.employee.lastName} (
                    {wf.employee.employeeCode}) · {wf.employee.department.name} ·{" "}
                    Created {formatDateTime(wf.createdAt)} · Retries: {wf.retryCount}
                  </p>
                </div>

                {wf.status === "FAILED" && (
                  <Button
                    size="sm"
                    onClick={() => handleRetry(wf.id)}
                    disabled={busyId === wf.id}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {busyId === wf.id ? "Retrying..." : "Retry Failed Steps"}
                  </Button>
                )}
              </div>

              {wf.errorMessage && (
                <div className="mt-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                  <strong>Invariant / Connector Alert:</strong> {wf.errorMessage}
                </div>
              )}

              {/* Stepper */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {wf.steps.map((step) => (
                  <div
                    key={step.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-zinc-400">
                        Step {step.stepOrder}
                      </span>
                      {step.status === "COMPLETED" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : step.status === "FAILED" ? (
                        <XCircle className="h-3.5 w-3.5 text-red-600" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-amber-500" />
                      )}
                    </div>
                    <p className="mt-1 text-xs font-medium">{step.name}</p>
                    <p className="mt-1 text-[11px] text-zinc-500">{step.status}</p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WorkflowsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <WorkflowsContent />
    </Suspense>
  );
}
