"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileText, Search } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import { DEVELOPER_CONFIG } from "@/config/developer";

interface AuditRow {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  severity: string;
  details: Record<string, unknown>;
  createdAt: string;
  employee: {
    employeeCode: string;
    firstName: string;
    lastName: string;
  } | null;
}

export default function AuditPage() {
  const [events, setEvents] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set("pageSize", "100");
      if (search) qs.set("search", search);
      if (severity) qs.set("severity", severity);

      const res = await fetch(`/api/audit?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) setEvents(json.data.items || []);
    } finally {
      setLoading(false);
    }
  }, [search, severity]);

  useEffect(() => {
    load();
  }, [load]);

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Provisio Enterprise Audit & Compliance Report", 14, 16);
    doc.setFontSize(9);
    doc.text(
      `Generated: ${new Date().toISOString()} · ${DEVELOPER_CONFIG.attribution}`,
      14,
      22
    );

    autoTable(doc, {
      startY: 28,
      head: [["Timestamp", "Action", "Severity", "Actor", "Entity", "Employee"]],
      body: events.map((e) => [
        new Date(e.createdAt).toISOString(),
        e.action,
        e.severity,
        e.actorEmail,
        `${e.entityType}:${e.entityId.slice(0, 10)}`,
        e.employee
          ? `${e.employee.employeeCode} ${e.employee.firstName} ${e.employee.lastName}`
          : "—",
      ]),
      styles: { fontSize: 8 },
    });

    doc.save("provisio-audit-report.pdf");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Audit &amp; Compliance Trail
          </h1>
          <p className="text-sm text-zinc-500">
            Immutable append-only ledger of lifecycle events, approvals, and
            SCIM connector runs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/audit?format=csv">
            <Button variant="outline" size="sm">
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </a>
          <Button size="sm" onClick={exportPdf} disabled={events.length === 0}>
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </Button>
        </div>
      </div>

      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by action, actor email, or entity..."
            className="pl-9"
          />
        </div>
        <Select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="sm:w-44"
        >
          <option value="">All Severities</option>
          <option value="INFO">INFO</option>
          <option value="WARNING">WARNING</option>
          <option value="CRITICAL">CRITICAL</option>
        </Select>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6">
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="text-left font-medium px-4 py-3">Timestamp</th>
                  <th className="text-left font-medium px-4 py-3">Action</th>
                  <th className="text-left font-medium px-4 py-3">Severity</th>
                  <th className="text-left font-medium px-4 py-3">Actor</th>
                  <th className="text-left font-medium px-4 py-3">Entity / Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-2.5 text-xs text-zinc-500 whitespace-nowrap">
                      {formatDateTime(e.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-mono font-medium">
                      {e.action}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge variant={statusBadgeVariant(e.severity)}>
                        {e.severity}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-xs">{e.actorEmail}</td>
                    <td className="px-4 py-2.5 text-xs text-zinc-500">
                      <span className="font-mono">
                        {e.entityType}:{e.entityId.slice(0, 12)}
                      </span>
                      {e.employee && (
                        <span>
                          {" "}
                          · {e.employee.firstName} {e.employee.lastName}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
