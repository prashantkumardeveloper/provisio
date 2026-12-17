"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GitBranch,
  KeyRound,
  CheckSquare,
  Plug,
  ClipboardCheck,
  BrainCircuit,
  ScrollText,
  LogOut,
  Moon,
  Sun,
  Bell,
  Menu,
  X,
  UserCog,
  FileCode2,
} from "lucide-react";
import { ProvisioLogo } from "@/components/ui/provisio-logo";
import { useTheme } from "@/components/ui/theme-provider";
import { Badge, Button } from "@/components/ui/primitives";
import { cn, formatDateTime } from "@/lib/utils";
import { DEVELOPER_CONFIG } from "@/config/developer";
import { hasPermission, type Permission } from "@/lib/auth/rbac";
import type { UserRole } from "@prisma/client";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: string;
  employeeId?: string | null;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

const NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
}> = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, permission: "dashboard:read" },
  { href: "/dashboard/employees", label: "Employees & JML", icon: Users, permission: "employees:read" },
  { href: "/dashboard/workflows", label: "Workflow Engine", icon: GitBranch, permission: "workflows:read" },
  { href: "/dashboard/access", label: "Access Catalog", icon: KeyRound, permission: "access:read" },
  { href: "/dashboard/approvals", label: "Approvals", icon: CheckSquare, permission: "approvals:read" },
  { href: "/dashboard/connectors", label: "SCIM Connectors", icon: Plug, permission: "connectors:read" },
  { href: "/dashboard/reviews", label: "Access Reviews", icon: ClipboardCheck, permission: "reviews:read" },
  { href: "/dashboard/risk", label: "Risk Intelligence", icon: BrainCircuit, permission: "risk:read" },
  { href: "/dashboard/audit", label: "Audit & Compliance", icon: ScrollText, permission: "audit:read" },
  { href: "/dashboard/profile", label: "Profile & Security", icon: UserCog },
];

export function AppShell({
  user,
  children,
}: {
  user: CurrentUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const json = await res.json();
        setNotifications(json.data.notifications || []);
        setUnreadCount(json.data.unreadCount || 0);
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [pathname]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col transition-transform lg:translate-x-0 lg:static",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="h-14 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800">
          <Link href="/">
            <ProvisioLogo size="sm" />
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 text-zinc-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.filter(
            (item) =>
              !item.permission ||
              hasPermission(user.role as UserRole, item.permission)
          ).map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
          <a
            href="/api/openapi.json"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            OpenAPI 3.0 Spec
          </a>
          <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 p-2.5 border border-zinc-200/80 dark:border-zinc-800">
            <p className="text-xs font-medium truncate">{user.name}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <Badge variant="info">{user.role}</Badge>
              <button
                onClick={handleLogout}
                className="text-xs text-zinc-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          </div>
          <p className="text-[10px] text-center text-zinc-400">
            {DEVELOPER_CONFIG.attribution}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-sm px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-zinc-200 dark:border-zinc-800"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-zinc-500 hidden sm:inline">
              Enterprise Identity Lifecycle &amp; Access Governance
            </span>
          </div>

          <div className="flex items-center gap-2 relative">
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </Button>

            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-red-600 px-1.5 py-0.2 text-[10px] text-white font-semibold">
                    {unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                    <span className="text-xs font-semibold">Notifications</span>
                    <button
                      onClick={markAllRead}
                      className="text-xs text-blue-600 hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-zinc-500 text-center">
                        No notifications
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            "p-3 text-xs",
                            !n.isRead && "bg-blue-50/40 dark:bg-blue-950/20"
                          )}
                        >
                          <p className="font-medium text-zinc-900 dark:text-zinc-100">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-zinc-500">{n.message}</p>
                          <p className="mt-1 text-[10px] text-zinc-400">
                            {formatDateTime(n.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
