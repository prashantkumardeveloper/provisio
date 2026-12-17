"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  UserPlus,
  Search,
  ArrowLeftRight,
  UserMinus,
  Eye,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Select,
  Skeleton,
  statusBadgeVariant,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";

interface EmployeeRow {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  location: string;
  hireDate: string;
  department: { id: string; name: string; code: string };
  position: { id: string; title: string; level: string };
  _count: { accessGrants: number; appAccounts: number };
}

interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

interface PositionOption {
  id: string;
  title: string;
  departmentId: string;
  defaultRole?: { id: string; name: string } | null;
}

function EmployeesContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [positions, setPositions] = useState<PositionOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [deptFilter, setDeptFilter] = useState(searchParams.get("departmentId") || "");

  // Joiner modal state
  const [joinerOpen, setJoinerOpen] = useState(false);
  const [joinerForm, setJoinerForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    departmentId: "",
    positionId: "",
    location: "Remote",
  });
  const [submitting, setSubmitting] = useState(false);

  // Mover modal state
  const [moverTarget, setMoverTarget] = useState<EmployeeRow | null>(null);
  const [moverForm, setMoverForm] = useState({
    targetDepartmentId: "",
    targetPositionId: "",
  });

  // Leaver confirm dialog state
  const [leaverTarget, setLeaverTarget] = useState<EmployeeRow | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (statusFilter) qs.set("status", statusFilter);
      if (deptFilter) qs.set("departmentId", deptFilter);
      qs.set("pageSize", "50");

      const [empRes, deptRes] = await Promise.all([
        fetch(`/api/employees?${qs.toString()}`),
        fetch("/api/departments"),
      ]);
      const empJson = await empRes.json();
      const deptJson = await deptRes.json();

      if (empRes.ok) setEmployees(empJson.data.items || []);
      if (deptRes.ok) {
        const depts = deptJson.data.departments || [];
        const pos = deptJson.data.positions || [];
        setDepartments(depts);
        setPositions(pos);
        if (depts.length > 0 && !joinerForm.departmentId) {
          const firstDept = depts[0].id;
          const firstPos = pos.find((p: PositionOption) => p.departmentId === firstDept)?.id || pos[0]?.id || "";
          setJoinerForm((f) => ({ ...f, departmentId: firstDept, positionId: firstPos }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, deptFilter, joinerForm.departmentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateJoiner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...joinerForm, triggerOnboarding: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Joiner failed", description: json.error });
        return;
      }
      toast({
        type: "success",
        title: "Joiner workflow initiated",
        description: `Status: ${json.data.workflow?.status || "CREATED"}`,
      });
      setJoinerOpen(false);
      setJoinerForm((f) => ({ ...f, firstName: "", lastName: "", email: "" }));
      loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleMover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moverTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/lifecycle/mover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: moverTarget.id,
          targetDepartmentId: moverForm.targetDepartmentId,
          targetPositionId: moverForm.targetPositionId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Mover failed", description: json.error });
        return;
      }
      toast({
        type: "success",
        title: "Mover workflow initiated",
        description: `Workflow status: ${json.data.workflow.status}`,
      });
      setMoverTarget(null);
      loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleLeaver = async () => {
    if (!leaverTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/lifecycle/leaver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: leaverTarget.id,
          reason: "Terminated via Lifecycle Console",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Leaver failed", description: json.error });
        return;
      }
      const wfStatus = json.data.workflow.status;
      toast({
        type: wfStatus === "COMPLETED" ? "success" : "error",
        title:
          wfStatus === "COMPLETED"
            ? "Leaver deprovisioning completed"
            : "Leaver deprovisioning escalated",
        description:
          wfStatus === "COMPLETED"
            ? "All SCIM accounts and grants revoked."
            : json.data.workflow.errorMessage,
      });
      setLeaverTarget(null);
      loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const joinerPositions = positions.filter(
    (p) => !joinerForm.departmentId || p.departmentId === joinerForm.departmentId
  );
  const moverPositions = positions.filter(
    (p) =>
      !moverForm.targetDepartmentId ||
      p.departmentId === moverForm.targetDepartmentId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Employees &amp; Lifecycle (JML)
          </h1>
          <p className="text-sm text-zinc-500">
            Manage employee directory and trigger Joiner, Mover, and Leaver
            workflows.
          </p>
        </div>
        <Button onClick={() => setJoinerOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Onboard Joiner
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-2.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or employee code..."
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-48"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="PRE_HIRE">PRE_HIRE</option>
          <option value="TRANSFERRING">TRANSFERRING</option>
          <option value="OFFBOARDING">OFFBOARDING</option>
          <option value="TERMINATED">TERMINATED</option>
        </Select>
        <Select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="sm:w-52"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : employees.length === 0 ? (
          <EmptyState
            title="No matching employees"
            description="Adjust search filters or onboard a new Joiner employee."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="text-left font-medium px-4 py-3">Employee</th>
                  <th className="text-left font-medium px-4 py-3">Department &amp; Role</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-left font-medium px-4 py-3">Grants / Apps</th>
                  <th className="text-left font-medium px-4 py-3">Hire Date</th>
                  <th className="text-right font-medium px-4 py-3">Lifecycle Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {employees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/employees/${emp.id}`}
                        className="font-medium hover:text-blue-600"
                      >
                        {emp.firstName} {emp.lastName}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        <span className="font-mono">{emp.employeeCode}</span> ·{" "}
                        {emp.email}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium">{emp.department.name}</p>
                      <p className="text-xs text-zinc-500">{emp.position.title}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadgeVariant(emp.status)}>
                        {emp.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                      {emp._count.accessGrants} grants · {emp._count.appAccounts} apps
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">
                      {formatDate(emp.hireDate)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link href={`/dashboard/employees/${emp.id}`}>
                          <Button variant="outline" size="sm">
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </Button>
                        </Link>
                        {emp.status !== "TERMINATED" && emp.status !== "OFFBOARDING" && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setMoverTarget(emp);
                                const nextDept = departments[0]?.id || emp.department.id;
                                const nextPos =
                                  positions.find((p) => p.departmentId === nextDept)?.id ||
                                  emp.position.id;
                                setMoverForm({
                                  targetDepartmentId: nextDept,
                                  targetPositionId: nextPos,
                                });
                              }}
                            >
                              <ArrowLeftRight className="h-3.5 w-3.5" />
                              Mover
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setLeaverTarget(emp)}
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                              Leaver
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Joiner Modal */}
      {joinerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg p-6">
            <h2 className="text-lg font-semibold">Onboard New Joiner</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Creates employee identity, calculates role permissions, and
              starts Joiner workflow.
            </p>
            <form onSubmit={handleCreateJoiner} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium block mb-1">First Name</label>
                  <Input
                    required
                    value={joinerForm.firstName}
                    onChange={(e) =>
                      setJoinerForm({ ...joinerForm, firstName: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="text-xs font-medium block mb-1">Last Name</label>
                  <Input
                    required
                    value={joinerForm.lastName}
                    onChange={(e) =>
                      setJoinerForm({ ...joinerForm, lastName: e.target.value })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Work Email</label>
                <Input
                  type="email"
                  required
                  placeholder="name@provisio.io"
                  value={joinerForm.email}
                  onChange={(e) =>
                    setJoinerForm({ ...joinerForm, email: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium block mb-1">Department</label>
                  <Select
                    value={joinerForm.departmentId}
                    onChange={(e) => {
                      const deptId = e.target.value;
                      const posId =
                        positions.find((p) => p.departmentId === deptId)?.id || "";
                      setJoinerForm({
                        ...joinerForm,
                        departmentId: deptId,
                        positionId: posId,
                      });
                    }}
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium block mb-1">Position</label>
                  <Select
                    value={joinerForm.positionId}
                    onChange={(e) =>
                      setJoinerForm({ ...joinerForm, positionId: e.target.value })
                    }
                  >
                    {joinerPositions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Location</label>
                <Input
                  value={joinerForm.location}
                  onChange={(e) =>
                    setJoinerForm({ ...joinerForm, location: e.target.value })
                  }
                />
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setJoinerOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Onboarding..." : "Create & Run Joiner"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Mover Modal */}
      {moverTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md p-6">
            <h2 className="text-lg font-semibold">
              Transfer Employee (Mover)
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              Moving {moverTarget.firstName} {moverTarget.lastName} from{" "}
              <strong>{moverTarget.department.name}</strong> (
              {moverTarget.position.title}). Obsolete permissions will be
              scheduled for revocation.
            </p>
            <form onSubmit={handleMover} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium block mb-1">
                  Target Department
                </label>
                <Select
                  value={moverForm.targetDepartmentId}
                  onChange={(e) => {
                    const deptId = e.target.value;
                    const posId =
                      positions.find((p) => p.departmentId === deptId)?.id || "";
                    setMoverForm({
                      targetDepartmentId: deptId,
                      targetPositionId: posId,
                    });
                  }}
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">
                  Target Position
                </label>
                <Select
                  value={moverForm.targetPositionId}
                  onChange={(e) =>
                    setMoverForm({
                      ...moverForm,
                      targetPositionId: e.target.value,
                    })
                  }
                >
                  {moverPositions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMoverTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Processing..." : "Initiate Transfer"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Leaver Confirmation */}
      <ConfirmDialog
        open={Boolean(leaverTarget)}
        title="Initiate Same-Day Termination (Leaver)"
        description={
          leaverTarget
            ? `This will initiate offboarding for ${leaverTarget.firstName} ${leaverTarget.lastName}, deactivate all connected SCIM app accounts, and revoke all active access grants. If any connector fails, the workflow will escalate and never mark complete.`
            : ""
        }
        confirmLabel="Terminate & Deprovision"
        danger
        loading={submitting}
        onCancel={() => setLeaverTarget(null)}
        onConfirm={handleLeaver}
      />
    </div>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EmployeesContent />
    </Suspense>
  );
}
