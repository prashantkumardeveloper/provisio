"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, ArrowRight, KeyRound } from "lucide-react";
import { ProvisioLogo } from "@/components/ui/provisio-logo";
import { Button, Card, Input, Badge } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { DEVELOPER_CONFIG } from "@/config/developer";

const DEMO_ACCOUNTS = [
  {
    role: "ADMIN",
    email: "admin@provisio.io",
    label: "IT Admin",
    desc: "Full platform, RBAC, workflows, connectors & audit",
  },
  {
    role: "HR",
    email: "hr@provisio.io",
    label: "HR Manager",
    desc: "Joiner onboarding, mover transfers & leaver offboarding",
  },
  {
    role: "MANAGER",
    email: "manager@provisio.io",
    label: "Department Manager",
    desc: "Team approvals, access reviews & department transfers",
  },
  {
    role: "SECURITY_ANALYST",
    email: "security@provisio.io",
    label: "Security Analyst",
    desc: "Risk intelligence, sensitive approvals, SCIM & audit",
  },
  {
    role: "EMPLOYEE",
    email: "employee@provisio.io",
    label: "Employee",
    desc: "Read-only access visibility and dashboard overview",
  },
];

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [email, setEmail] = useState("admin@provisio.io");
  const [password, setPassword] = useState("Provisio@2026");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({
          type: "error",
          title: "Authentication failed",
          description: json.error || "Invalid credentials",
        });
        return;
      }

      toast({
        type: "success",
        title: "Signed in to Provisio",
        description: `Welcome back, ${json.data.user.name}`,
      });
      const redirect = searchParams.get("redirect") || "/dashboard";
      router.push(redirect);
      router.refresh();
    } catch {
      toast({
        type: "error",
        title: "Network error",
        description: "Unable to reach authentication service.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-zinc-50 dark:bg-zinc-950 p-4 sm:p-8">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Login Card */}
        <Card className="p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <Link href="/">
              <ProvisioLogo />
            </Link>
            <Badge variant="info">RBAC Protected</Badge>
          </div>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">
            Sign in to Provisio Console
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            Access enterprise identity lifecycle workflows, approvals, and risk
            governance.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Work Email
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@provisio.io"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Password
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-xs text-zinc-500 text-center">
            {DEVELOPER_CONFIG.attribution}
          </p>
        </Card>

        {/* Demo Accounts Card */}
        <Card className="p-6 sm:p-8 bg-zinc-50/60 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            One-Click Demo Role Accounts
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Click any role below to populate credentials (password:{" "}
            <code className="font-mono text-zinc-800 dark:text-zinc-200">
              Provisio@2026
            </code>
            ).
          </p>

          <div className="mt-4 space-y-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword("Provisio@2026");
                }}
                className="w-full text-left rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 hover:border-blue-500 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{acc.label}</span>
                  <Badge variant="neutral">{acc.role}</Badge>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 font-mono">
                  <KeyRound className="h-3 w-3" />
                  {acc.email}
                </div>
                <p className="mt-1 text-xs text-zinc-500">{acc.desc}</p>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50 dark:bg-zinc-950" />}>
      <LoginForm />
    </Suspense>
  );
}
