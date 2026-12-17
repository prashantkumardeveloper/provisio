"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Ghost, ShieldAlert, KeyRound, Pencil } from "lucide-react";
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

interface RoleItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isPrivileged: boolean;
  riskLevel: string;
  department: { id: string; name: string } | null;
  roleEntitlements: Array<{
    entitlement: {
      id: string;
      code: string;
      name: string;
      sensitivity: string;
      app: { name: string };
    };
  }>;
  _count: { employeeRoles: number };
}

interface EntitlementItem {
  id: string;
  code: string;
  name: string;
  sensitivity: string;
  requiresApproval: boolean;
  app: { id: string; name: string; slug: string };
  _count: { accessGrants: number };
}

interface GrantItem {
  id: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  entitlementCode: string;
  entitlementName: string;
  sensitivity: string;
  appName: string;
  status: string;
  expiresAt: string | null;
  isExcess: boolean;
  isExpiringSoon: boolean;
}

interface OrphanItem {
  id: string;
  externalId: string;
  username: string;
  email: string;
  displayName: string;
  groups: string[];
  orphanReason: string;
  app: { name: string };
}

export default function AccessCatalogPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<"roles" | "entitlements" | "grants" | "orphans">("roles");
  const [grantFilter, setGrantFilter] = useState<string>("");
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [entitlements, setEntitlements] = useState<EntitlementItem[]>([]);
  const [grants, setGrants] = useState<GrantItem[]>([]);
  const [orphans, setOrphans] = useState<OrphanItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [roleModal, setRoleModal] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleForm, setRoleForm] = useState({
    code: "",
    name: "",
    description: "",
    riskLevel: "MEDIUM",
    isPrivileged: false,
    entitlementIds: [] as string[],
  });

  const [grantModal, setGrantModal] = useState(false);
  const [employeesList, setEmployeesList] = useState<
    Array<{ id: string; firstName: string; lastName: string; employeeCode: string }>
  >([]);
  const [grantForm, setGrantForm] = useState({
    employeeId: "",
    entitlementId: "",
    justification: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, eRes, gRes, oRes, empRes] = await Promise.all([
        fetch("/api/roles"),
        fetch("/api/entitlements"),
        fetch(`/api/access-grants${grantFilter ? `?filter=${grantFilter}` : ""}`),
        fetch("/api/orphans"),
        fetch("/api/employees?pageSize=100"),
      ]);
      if (rRes.ok) setRoles((await rRes.json()).data.roles || []);
      if (eRes.ok) {
        const ents = (await eRes.json()).data.entitlements || [];
        setEntitlements(ents);
        if (ents.length > 0 && !grantForm.entitlementId) {
          setGrantForm((f) => ({ ...f, entitlementId: ents[0].id }));
        }
      }
      if (gRes.ok) setGrants((await gRes.json()).data.grants || []);
      if (oRes.ok) setOrphans((await oRes.json()).data.orphans || []);
      if (empRes.ok) {
        const emps = (await empRes.json()).data.items || [];
        setEmployeesList(emps);
        if (emps.length > 0 && !grantForm.employeeId) {
          setGrantForm((f) => ({ ...f, employeeId: emps[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [grantFilter, grantForm.employeeId, grantForm.entitlementId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEdit = Boolean(editingRoleId);
    const res = await fetch(
      isEdit ? `/api/roles/${editingRoleId}` : "/api/roles",
      {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roleForm),
      }
    );
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Role save failed", description: json.error });
      return;
    }
    toast({ type: "success", title: isEdit ? "Role updated" : "Role created" });
    setRoleModal(false);
    setEditingRoleId(null);
    setRoleForm({
      code: "",
      name: "",
      description: "",
      riskLevel: "MEDIUM",
      isPrivileged: false,
      entitlementIds: [],
    });
    loadAll();
  };

  const handleGrantDirectAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/access-grants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(grantForm),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Grant failed", description: json.error });
      return;
    }
    toast({
      type: json.data.pendingApproval ? "info" : "success",
      title: json.data.pendingApproval
        ? "Approval requested for sensitive entitlement"
        : "Access granted & SCIM synced",
    });
    setGrantModal(false);
    setGrantForm((f) => ({ ...f, justification: "" }));
    loadAll();
  };

  const handleDeleteRole = async (id: string) => {
    const res = await fetch(`/api/roles/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ type: "success", title: "Role deleted" });
      loadAll();
    } else {
      const json = await res.json();
      toast({ type: "error", title: "Delete failed", description: json.error });
    }
  };

  const handleRevokeGrant = async (id: string) => {
    const res = await fetch(`/api/access-grants/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ type: "success", title: "Grant revoked" });
      loadAll();
    }
  };

  const handleRemediateOrphan = async (id: string) => {
    const res = await fetch(`/api/orphans/${id}/remediate`, { method: "POST" });
    if (res.ok) {
      toast({ type: "success", title: "Orphan account deactivated via SCIM" });
      loadAll();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Access Catalog &amp; Governance
          </h1>
          <p className="text-sm text-zinc-500">
            Manage RBAC roles, entitlement policies, excess/expiring grants, and
            orphan accounts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setGrantModal(true)}>
            <KeyRound className="h-4 w-4" />
            Request / Grant Access
          </Button>
          <Button
            onClick={() => {
              setEditingRoleId(null);
              setRoleForm({
                code: "",
                name: "",
                description: "",
                riskLevel: "MEDIUM",
                isPrivileged: false,
                entitlementIds: [],
              });
              setRoleModal(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Role Policy
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        {[
          { id: "roles", label: `Roles (${roles.length})` },
          { id: "entitlements", label: `Entitlements (${entitlements.length})` },
          { id: "grants", label: `Actual Grants (${grants.length})` },
          { id: "orphans", label: `Orphan Accounts (${orphans.length})` },
        ].map((t) => (
          <Button
            key={t.id}
            variant={tab === t.id ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab(t.id as typeof tab)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : tab === "roles" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {roles.map((role) => (
            <Card key={role.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold">{role.name}</h3>
                      <Badge variant={statusBadgeVariant(role.riskLevel)}>
                        {role.riskLevel}
                      </Badge>
                      {role.isPrivileged && <Badge variant="purple">PRIVILEGED</Badge>}
                    </div>
                    <p className="text-xs font-mono text-zinc-400 mt-0.5">
                      {role.code} · {role._count.employeeRoles} assigned employee(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingRoleId(role.id);
                        setRoleForm({
                          code: role.code,
                          name: role.name,
                          description: role.description || "",
                          riskLevel: role.riskLevel,
                          isPrivileged: role.isPrivileged,
                          entitlementIds: role.roleEntitlements.map(
                            (re) => re.entitlement.id
                          ),
                        });
                        setRoleModal(true);
                      }}
                      title="Edit role"
                    >
                      <Pencil className="h-3.5 w-3.5 text-zinc-400 hover:text-blue-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteRole(role.id)}
                      title="Delete role"
                    >
                      <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-600" />
                    </Button>
                  </div>
                </div>
                {role.description && (
                  <p className="mt-2 text-xs text-zinc-500">{role.description}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {role.roleEntitlements.map((re) => (
                    <Badge key={re.entitlement.id} variant="neutral">
                      {re.entitlement.app.name}: {re.entitlement.code}
                    </Badge>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : tab === "entitlements" ? (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className="text-left font-medium px-4 py-3">Entitlement</th>
                <th className="text-left font-medium px-4 py-3">Application</th>
                <th className="text-left font-medium px-4 py-3">Sensitivity</th>
                <th className="text-left font-medium px-4 py-3">Approval</th>
                <th className="text-left font-medium px-4 py-3">Active Holders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {entitlements.map((ent) => (
                <tr key={ent.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-zinc-400" />
                      {ent.name}
                    </p>
                    <p className="text-xs font-mono text-zinc-400">{ent.code}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{ent.app.name}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusBadgeVariant(ent.sensitivity)}>
                      {ent.sensitivity}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {ent.requiresApproval ? (
                      <Badge variant="warning">Approval Required</Badge>
                    ) : (
                      "Auto-Provision"
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">{ent._count.accessGrants}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : tab === "grants" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "", label: "All Active Grants" },
              { id: "excess", label: "Excess Permissions" },
              { id: "expiring", label: "Expiring Soon (14d)" },
              { id: "pending_revocation", label: "Pending Revocation" },
            ].map((f) => (
              <Button
                key={f.id}
                size="sm"
                variant={grantFilter === f.id ? "secondary" : "ghost"}
                onClick={() => setGrantFilter(f.id)}
              >
                {f.label}
              </Button>
            ))}
          </div>

          <Card className="overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-xs text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="text-left font-medium px-4 py-3">Employee</th>
                  <th className="text-left font-medium px-4 py-3">Entitlement</th>
                  <th className="text-left font-medium px-4 py-3">Governance State</th>
                  <th className="text-left font-medium px-4 py-3">Expires</th>
                  <th className="text-right font-medium px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {grants.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{g.employeeName}</p>
                      <p className="text-xs text-zinc-500">
                        {g.employeeCode} · {g.department}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium">{g.entitlementName}</p>
                      <p className="text-xs text-zinc-500">
                        {g.appName} · <span className="font-mono">{g.entitlementCode}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant={statusBadgeVariant(g.status)}>{g.status}</Badge>
                        {g.isExcess && (
                          <Badge variant="danger">
                            <ShieldAlert className="h-3 w-3" />
                            EXCESS
                          </Badge>
                        )}
                        {g.isExpiringSoon && <Badge variant="warning">EXPIRING SOON</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">
                      {formatDate(g.expiresAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRevokeGrant(g.id)}
                      >
                        Revoke
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      ) : (
        <div className="space-y-3">
          {orphans.length === 0 ? (
            <Card className="p-8 text-center text-sm text-zinc-500">
              No active orphan accounts detected across connected SCIM apps.
            </Card>
          ) : (
            orphans.map((o) => (
              <Card
                key={o.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-red-200 dark:border-red-900"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Ghost className="h-4 w-4 text-red-600" />
                    <span className="font-semibold">{o.displayName}</span>
                    <Badge variant="danger">ORPHAN ACCOUNT</Badge>
                  </div>
                  <p className="text-xs font-mono text-zinc-500 mt-1">
                    {o.app.name} · {o.externalId} · {o.email}
                  </p>
                  <p className="text-xs text-red-600 mt-1">{o.orphanReason}</p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => handleRemediateOrphan(o.id)}
                >
                  Deactivate Orphan Account
                </Button>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Role Modal (Create / Edit) */}
      {roleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-semibold">
              {editingRoleId ? "Edit Role Bundle" : "Create Role Bundle"}
            </h2>
            <form onSubmit={handleSaveRole} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium block mb-1">Role Code</label>
                  <Input
                    required
                    disabled={Boolean(editingRoleId)}
                    placeholder="ROLE_DATA_ENG"
                    value={roleForm.code}
                    onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium block mb-1">Risk Level</label>
                  <Select
                    value={roleForm.riskLevel}
                    onChange={(e) =>
                      setRoleForm({ ...roleForm, riskLevel: e.target.value })
                    }
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Role Name</label>
                <Input
                  required
                  placeholder="Data Platform Engineer"
                  value={roleForm.name}
                  onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Description</label>
                <Input
                  value={roleForm.description}
                  onChange={(e) =>
                    setRoleForm({ ...roleForm, description: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1.5">
                  Entitlements
                </label>
                <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-md p-2.5">
                  {entitlements.map((ent) => {
                    const checked = roleForm.entitlementIds.includes(ent.id);
                    return (
                      <label
                        key={ent.id}
                        className="flex items-center gap-2 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...roleForm.entitlementIds, ent.id]
                              : roleForm.entitlementIds.filter((x) => x !== ent.id);
                            setRoleForm({ ...roleForm, entitlementIds: next });
                          }}
                        />
                        <span className="font-medium">{ent.name}</span>
                        <span className="text-zinc-400">({ent.app.name})</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setRoleModal(false);
                    setEditingRoleId(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingRoleId ? "Save Changes" : "Create Role"}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Grant / Request Access Modal */}
      {grantModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md p-6">
            <h2 className="text-lg font-semibold">Grant / Request Entitlement</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Sensitive entitlements automatically route through maker-checker
              approval before provisioning.
            </p>
            <form onSubmit={handleGrantDirectAccess} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-medium block mb-1">Employee</label>
                <Select
                  value={grantForm.employeeId}
                  onChange={(e) =>
                    setGrantForm({ ...grantForm, employeeId: e.target.value })
                  }
                >
                  {employeesList.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.employeeCode})
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Entitlement</label>
                <Select
                  value={grantForm.entitlementId}
                  onChange={(e) =>
                    setGrantForm({ ...grantForm, entitlementId: e.target.value })
                  }
                >
                  {entitlements.map((ent) => (
                    <option key={ent.id} value={ent.id}>
                      {ent.name} ({ent.app.name}) [{ent.sensitivity}]
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Justification</label>
                <Input
                  required
                  placeholder="Business reason for access request..."
                  value={grantForm.justification}
                  onChange={(e) =>
                    setGrantForm({ ...grantForm, justification: e.target.value })
                  }
                />
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setGrantModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Submit Request</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
