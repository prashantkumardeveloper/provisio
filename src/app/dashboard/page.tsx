"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  UserPlus,
  Clock,
  ArrowLeftRight,
  UserMinus,
  AlertTriangle,
  Ghost,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend,
} from "recharts";
import {
  Badge,
  Button,
  Card,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";

interface DashboardData {
  kpis: {
    totalEmployees: number;
    activeEmployees: number;
    pendingOnboarding: number;
    pendingApprovals: number;
    changingDepartments: number;
    pendingOffboarding: number;
    excessAccessDetected: number;
    orphanAccounts: number;
    failedConnectorRuns: number;
    overdueReviews: number;
  };
  recentWorkflows: Array<{
    id: string;
    type: string;
    status: string;
    summary: string;
    createdAt: string;
    escalatedAt: string | null;
    employee: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      department: { name: string };
    };
  }>;
  riskDistribution: Array<{ level: string; count: number; fill: string }>;
  lifecycleAnalytics: Array<{
    month: string;
    onboarding: number;
    transfers: number;
    offboarding: number;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
      setData(json.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-red-600">{error || "Unable to load metrics"}</p>
        <Button onClick={load} variant="outline" className="mt-4">
          <RefreshCw className="h-4 w-4" />
          Retry
        </Button>
      </Card>
    );
  }

  const kpiCards = [
    {
      label: "Total Employees",
      value: data.kpis.totalEmployees,
      icon: Users,
      href: "/dashboard/employees",
      accent: "text-zinc-700 dark:text-zinc-300",
    },
    {
      label: "Active Employees",
      value: data.kpis.activeEmployees,
      icon: UserCheck,
      href: "/dashboard/employees?status=ACTIVE",
      accent: "text-emerald-600",
    },
    {
      label: "Pending Onboarding",
      value: data.kpis.pendingOnboarding,
      icon: UserPlus,
      href: "/dashboard/workflows?type=JOINER",
      accent: "text-blue-600",
    },
    {
      label: "Pending Approvals",
      value: data.kpis.pendingApprovals,
      icon: Clock,
      href: "/dashboard/approvals",
      accent: "text-amber-600",
    },
    {
      label: "Changing Departments",
      value: data.kpis.changingDepartments,
      icon: ArrowLeftRight,
      href: "/dashboard/workflows?type=MOVER",
      accent: "text-indigo-600",
    },
    {
      label: "Pending Offboarding",
      value: data.kpis.pendingOffboarding,
      icon: UserMinus,
      href: "/dashboard/workflows?type=LEAVER",
      accent: "text-red-600",
    },
    {
      label: "Excess Access Detected",
      value: data.kpis.excessAccessDetected,
      icon: AlertTriangle,
      href: "/dashboard/risk",
      accent: "text-orange-600",
    },
    {
      label: "Orphan Accounts",
      value: data.kpis.orphanAccounts,
      icon: Ghost,
      href: "/dashboard/access",
      accent: "text-red-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Governance Overview
          </h1>
          <p className="text-sm text-zinc-500">
            Real-time identity lifecycle telemetry, risk posture, and SCIM
            provisioning health.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link href="/dashboard/employees">
            <Button size="sm">
              <UserPlus className="h-3.5 w-3.5" />
              New Joiner
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href}>
              <Card className="p-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-500">
                    {kpi.label}
                  </span>
                  <Icon className={`h-4 w-4 ${kpi.accent}`} />
                </div>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-semibold tracking-tight">
                    {kpi.value}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold">
                Onboarding vs. Offboarding &amp; Transfers
              </h2>
              <p className="text-xs text-zinc-500">
                Lifecycle workflow volume across the last 6 months
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.lifecycleAnalytics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" opacity={0.4} />
                <XAxis dataKey="month" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="onboarding" name="Joiners" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="transfers" name="Movers" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="offboarding" name="Leavers" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold">Access Risk Distribution</h2>
              <p className="text-xs text-zinc-500">
                Open AI/ML &amp; policy risk findings by severity
              </p>
            </div>
            <Link href="/dashboard/risk">
              <Button variant="ghost" size="sm">
                Inspect Risk
              </Button>
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.riskDistribution} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" opacity={0.4} />
                <XAxis type="number" allowDecimals={false} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="level" fontSize={12} tickLine={false} axisLine={false} width={70} />
                <Tooltip />
                <Bar dataKey="count" name="Findings" radius={[0, 4, 4, 0]}>
                  {data.riskDistribution.map((entry) => (
                    <Cell key={entry.level} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Recent Workflow Activities */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Recent Workflow Activities</h2>
            <p className="text-xs text-zinc-500">
              Latest Joiner, Mover, Leaver, and Access Request executions
            </p>
          </div>
          <Link href="/dashboard/workflows">
            <Button variant="outline" size="sm">
              View All Workflows
            </Button>
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className="text-left font-medium px-5 py-2.5">Type</th>
                <th className="text-left font-medium px-5 py-2.5">Employee</th>
                <th className="text-left font-medium px-5 py-2.5">Summary</th>
                <th className="text-left font-medium px-5 py-2.5">Status</th>
                <th className="text-left font-medium px-5 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {data.recentWorkflows.map((wf) => (
                <tr
                  key={wf.id}
                  className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                >
                  <td className="px-5 py-3">
                    <Badge variant={statusBadgeVariant(wf.type)}>
                      {wf.type}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <Link
                      href={`/dashboard/employees/${wf.employee.id}`}
                      className="font-medium hover:text-blue-600"
                    >
                      {wf.employee.firstName} {wf.employee.lastName}
                    </Link>
                    <p className="text-xs text-zinc-500">
                      {wf.employee.employeeCode} · {wf.employee.department.name}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-xs text-zinc-600 dark:text-zinc-300 max-w-md truncate">
                    {wf.summary}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={statusBadgeVariant(wf.status)}>
                        {wf.status}
                      </Badge>
                      {wf.escalatedAt && (
                        <Badge variant="danger">ESCALATED</Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-zinc-500 whitespace-nowrap">
                    {formatDateTime(wf.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
