"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Check, X, AlertCircle } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";

interface ReviewItemRow {
  id: string;
  decision: string;
  comment: string | null;
  dueDate: string;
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
    sensitivity: string;
    app: { name: string };
  };
  reviewer: { name: string; email: string } | null;
}

interface CampaignRow {
  id: string;
  name: string;
  description: string | null;
  status: string;
  dueDate: string;
  summary: {
    total: number;
    completed: number;
    pending: number;
    approved: number;
    revoked: number;
    overdue: number;
    completionPct: number;
  };
  items: ReviewItemRow[];
}

export default function AccessReviewsPage() {
  const { toast } = useToast();
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    dueDays: 14,
    scope: "PRIVILEGED_AND_EXCESS",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reviews");
      const json = await res.json();
      if (res.ok) setCampaigns(json.data.campaigns || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Campaign creation failed", description: json.error });
      return;
    }
    toast({ type: "success", title: "Access review campaign launched" });
    setModalOpen(false);
    setForm({ name: "", description: "", dueDays: 14, scope: "PRIVILEGED_AND_EXCESS" });
    load();
  };

  const handleDecideItem = async (
    itemId: string,
    decision: "APPROVED" | "REVOKED"
  ) => {
    const res = await fetch(`/api/reviews/items/${itemId}/decide`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, comment: comments[itemId] || "" }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Decision failed", description: json.error });
      return;
    }
    toast({
      type: decision === "REVOKED" ? "info" : "success",
      title: `Review item ${decision.toLowerCase()}`,
    });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Access Review Campaigns
          </h1>
          <p className="text-sm text-zinc-500">
            Periodic manager certifications, overdue tracking, and automated
            revocation on reject.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Launch Campaign
        </Button>
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <div className="space-y-6">
          {campaigns.map((camp) => (
            <Card key={camp.id} className="p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-semibold">{camp.name}</h2>
                    <Badge variant={statusBadgeVariant(camp.status)}>
                      {camp.status}
                    </Badge>
                    {camp.summary.overdue > 0 && (
                      <Badge variant="danger">
                        <AlertCircle className="h-3 w-3" />
                        {camp.summary.overdue} OVERDUE
                      </Badge>
                    )}
                  </div>
                  {camp.description && (
                    <p className="text-xs text-zinc-500 mt-1">{camp.description}</p>
                  )}
                  <p className="text-xs text-zinc-500 mt-1">
                    Due {formatDate(camp.dueDate)} · Approved:{" "}
                    {camp.summary.approved} · Revoked: {camp.summary.revoked} ·
                    Pending: {camp.summary.pending}
                  </p>
                </div>

                <div className="w-full lg:w-56">
                  <div className="flex justify-between text-xs mb-1">
                    <span>Completion</span>
                    <span className="font-semibold">{camp.summary.completionPct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${camp.summary.completionPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-t border-zinc-200 dark:border-zinc-800">
                {camp.items.map((item) => {
                  const isOverdue =
                    item.decision === "PENDING" &&
                    new Date(item.dueDate) < new Date();
                  return (
                    <div
                      key={item.id}
                      className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">
                            {item.employee.firstName} {item.employee.lastName}
                          </span>
                          <Badge
                            variant={statusBadgeVariant(item.entitlement.sensitivity)}
                          >
                            {item.entitlement.name}
                          </Badge>
                          <Badge variant={statusBadgeVariant(item.decision)}>
                            {item.decision}
                          </Badge>
                          {isOverdue && <Badge variant="danger">OVERDUE</Badge>}
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {item.employee.department.name} ·{" "}
                          {item.entitlement.app.name} · Reviewer:{" "}
                          {item.reviewer?.name || "Unassigned"} · Due{" "}
                          {formatDate(item.dueDate)}
                        </p>
                        {item.comment && (
                          <p className="text-xs italic text-zinc-500 mt-0.5">
                            &ldquo;{item.comment}&rdquo;
                          </p>
                        )}
                      </div>

                      {item.decision === "PENDING" && (
                        <div className="flex items-center gap-2 shrink-0">
                          <Input
                            placeholder="Review comment..."
                            value={comments[item.id] || ""}
                            onChange={(e) =>
                              setComments({ ...comments, [item.id]: e.target.value })
                            }
                            className="w-44"
                          />
                          <Button
                            size="sm"
                            onClick={() => handleDecideItem(item.id, "APPROVED")}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Certify
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => handleDecideItem(item.id, "REVOKED")}
                          >
                            <X className="h-3.5 w-3.5" />
                            Revoke
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md p-6">
            <h2 className="text-lg font-semibold">Launch Access Review Campaign</h2>
            <form onSubmit={handleLaunchCampaign} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium block mb-1">Campaign Name</label>
                <Input
                  required
                  placeholder="Q1 Privileged Entitlement Audit"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Description</label>
                <Input
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium block mb-1">Scope</label>
                  <Select
                    value={form.scope}
                    onChange={(e) => setForm({ ...form, scope: e.target.value })}
                  >
                    <option value="PRIVILEGED_AND_EXCESS">Privileged &amp; Medium+</option>
                    <option value="ALL_ACTIVE">All Active Grants</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium block mb-1">Due (Days)</label>
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    value={form.dueDays}
                    onChange={(e) =>
                      setForm({ ...form, dueDays: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Launch Campaign</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
