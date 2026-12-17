"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, X, ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/utils";

interface ApprovalRow {
  id: string;
  title: string;
  description: string | null;
  status: string;
  requiredRole: string;
  decisionComment: string | null;
  createdAt: string;
  decidedAt: string | null;
  requester: { id: string; name: string; email: string } | null;
  approver: { id: string; name: string; email: string } | null;
  subjectEmployee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department: { name: string };
  };
  entitlement: {
    code: string;
    name: string;
    sensitivity: string;
    app: { name: string };
  } | null;
  workflow: { id: string; type: string; status: string };
}

export default function ApprovalsPage() {
  const { toast } = useToast();
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/approvals");
      const json = await res.json();
      if (res.ok) setApprovals(json.data.approvals || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDecide = async (id: string, decision: "APPROVED" | "REJECTED") => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/approvals/${id}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          comment: comments[id] || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          type: "error",
          title: "Approval blocked",
          description: json.error,
        });
        return;
      }
      toast({
        type: decision === "APPROVED" ? "success" : "info",
        title: `Request ${decision.toLowerCase()}`,
        description: `Workflow status: ${json.data.workflowStatus}`,
      });
      load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Access Approvals &amp; Maker-Checker
          </h1>
          <p className="text-sm text-zinc-500">
            Sensitive entitlement requests require independent approval;
            requesters and subjects cannot approve their own requests.
          </p>
        </div>
        <Badge variant="info">
          <ShieldCheck className="h-3.5 w-3.5" />
          Maker-Checker Enforced
        </Badge>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : approvals.length === 0 ? (
        <EmptyState
          title="No approval requests"
          description="Sensitive onboarding, mover, or access requests will appear here."
        />
      ) : (
        <div className="space-y-4">
          {approvals.map((app) => (
            <Card key={app.id} className="p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={statusBadgeVariant(app.status)}>
                      {app.status}
                    </Badge>
                    <Badge variant={statusBadgeVariant(app.workflow.type)}>
                      {app.workflow.type}
                    </Badge>
                    {app.entitlement && (
                      <Badge
                        variant={statusBadgeVariant(app.entitlement.sensitivity)}
                      >
                        {app.entitlement.sensitivity} · {app.entitlement.code}
                      </Badge>
                    )}
                  </div>
                  <h3 className="text-base font-semibold">{app.title}</h3>
                  {app.description && (
                    <p className="text-xs text-zinc-500">{app.description}</p>
                  )}
                  <p className="text-xs text-zinc-500">
                    Subject:{" "}
                    <strong>
                      {app.subjectEmployee.firstName}{" "}
                      {app.subjectEmployee.lastName}
                    </strong>{" "}
                    ({app.subjectEmployee.department.name}) · Requested by{" "}
                    {app.requester?.email || "System"} ·{" "}
                    {formatDateTime(app.createdAt)}
                  </p>
                  {app.decidedAt && (
                    <p className="text-xs text-zinc-500">
                      Decided by {app.approver?.email} on{" "}
                      {formatDateTime(app.decidedAt)}
                      {app.decisionComment ? ` — "${app.decisionComment}"` : ""}
                    </p>
                  )}
                </div>

                {app.status === "PENDING" && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <Input
                      placeholder="Approval comment..."
                      value={comments[app.id] || ""}
                      onChange={(e) =>
                        setComments({ ...comments, [app.id]: e.target.value })
                      }
                      className="sm:w-52"
                    />
                    <Button
                      size="sm"
                      onClick={() => handleDecide(app.id, "APPROVED")}
                      disabled={busyId === app.id}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleDecide(app.id, "REJECTED")}
                      disabled={busyId === app.id}
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
