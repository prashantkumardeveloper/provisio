"use client";

import React, { useEffect, useState } from "react";
import { Shield, KeyRound } from "lucide-react";
import { Badge, Button, Card, Input, Skeleton } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface ProfileResponse {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    lastLoginAt: string | null;
    employee: {
      employeeCode: string;
      location: string;
      department: { name: string };
      position: { title: string };
    } | null;
  };
  permissions: string[];
}

export default function ProfilePage() {
  const { toast } = useToast();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((json) => {
        if (json.data) {
          setProfile(json.data);
          setName(json.data.user?.name || "");
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Update failed", description: json.error });
        return;
      }
      toast({ type: "success", title: "Profile updated" });
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return <Skeleton className="h-72 w-full" />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Profile &amp; RBAC Security
        </h1>
        <p className="text-sm text-zinc-500">
          Manage your account profile, credentials, and view granted RBAC
          permissions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-blue-600" />
            Account Settings
          </h2>
          <form onSubmit={handleSave} className="mt-4 space-y-3">
            <div>
              <label className="text-xs font-medium block mb-1">Email</label>
              <Input value={profile.user.email} disabled />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Display Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">
                Current Password (optional)
              </label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">
                New Password (min 8 chars)
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-600" />
              Role &amp; Effective Permissions
            </h2>
            <Badge variant="info">{profile.user.role}</Badge>
          </div>
          {profile.user.employee && (
            <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 p-3 text-xs space-y-1">
              <p>
                <strong>Employee ID:</strong> {profile.user.employee.employeeCode}
              </p>
              <p>
                <strong>Department:</strong> {profile.user.employee.department.name}
              </p>
              <p>
                <strong>Position:</strong> {profile.user.employee.position.title}
              </p>
            </div>
          )}
          <div>
            <p className="text-xs text-zinc-500 mb-2">
              Assigned RBAC Scopes ({profile.permissions.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {profile.permissions.map((perm) => (
                <Badge key={perm} variant="neutral">
                  {perm}
                </Badge>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
