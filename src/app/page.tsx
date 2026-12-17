import Link from "next/link";
import {
  ShieldCheck,
  UserPlus,
  ArrowLeftRight,
  UserMinus,
  BrainCircuit,
  Plug,
  ScrollText,
  Lock,
  CheckCircle2,
  Mail,
  Phone,
  User,
  ArrowRight,
  Layers,
  GitBranch,
  Database,
  Server,
} from "lucide-react";
import { ProvisioLogo } from "@/components/ui/provisio-logo";
import { DEVELOPER_CONFIG } from "@/config/developer";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/">
            <ProvisioLogo size="md" />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <a href="#features" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Features
            </a>
            <a href="#jml" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              JML Workflows
            </a>
            <a href="#security" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Governance
            </a>
            <a href="#architecture" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Architecture
            </a>
            <a href="#contact" className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Contact &amp; Support
            </a>
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white px-3 py-1.5"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-4 py-2 text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Open Console
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 lg:py-28">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-6">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
              Enterprise IAM &amp; Zero-Trust Access Governance
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
              {DEVELOPER_CONFIG.productTagline}
            </h1>
            <p className="mt-6 text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
              Provisio automates employee onboarding, department transfers, and
              same-day offboarding across enterprise applications—combining a
              durable PostgreSQL workflow state machine, SCIM 2.0 provisioning,
              maker-checker approvals, and scikit-learn peer-group anomaly
              intelligence.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 text-sm font-medium shadow-xs transition-colors"
              >
                Launch Enterprise Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="/api/openapi.json"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-5 py-2.5 text-sm font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                View OpenAPI Spec
              </a>
            </div>
          </div>

          {/* Live Enterprise Architecture Preview Card */}
          <div className="mt-14 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-4 sm:p-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                {
                  label: "Durable Workflow Engine",
                  value: "7-State FSM",
                  desc: "PENDING → VERIFYING → COMPLETED with automatic retries & SLA escalation",
                },
                {
                  label: "Security Invariant",
                  value: "Maker-Checker",
                  desc: "Zero self-approvals & strict lock preventing leaver completion with active access",
                },
                {
                  label: "SCIM 2.0 Connectors",
                  value: "3 Mock SaaS Apps",
                  desc: "Provisio Mail, Provisio CRM & Project Workspace with failure/latency simulation",
                },
                {
                  label: "AI Risk Intelligence",
                  value: "IsolationForest ML",
                  desc: "FastAPI + scikit-learn peer-group outlier detection & role-mining bundles",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4"
                >
                  <p className="text-xs font-medium text-zinc-500">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-xl font-semibold text-zinc-950 dark:text-white">
                    {stat.value}
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {stat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Platform Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            Built for IT, HR, Security, and Compliance teams
          </h2>
          <p className="mt-3 text-zinc-600 dark:text-zinc-400">
            Every access grant, role transition, certification review, and
            connector call is governed by deterministic policy rules and recorded
            to an immutable audit log.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: KeyRoundIcon,
              title: "Desired vs. Actual Access Governance",
              desc: "Keep role-derived desired permissions strictly separated from actual granted entitlements. Surface access drift, expiring grants, and orphan accounts instantly.",
            },
            {
              icon: GitBranch,
              title: "PostgreSQL Durable State Machine",
              desc: "Idempotent workflows track every step from PENDING through AWAITING_APPROVAL, PROVISIONING, and VERIFYING with retry & deadline escalation.",
            },
            {
              icon: Plug,
              title: "SCIM 2.0 Provisioning & Fault Lab",
              desc: "Simulated Provisio Mail, CRM, and Project Workspace SCIM connectors with live request/response logs plus failure & slow-response testing modes.",
            },
            {
              icon: BrainCircuit,
              title: "AI/ML Peer-Group Risk Intelligence",
              desc: "Python FastAPI + scikit-learn IsolationForest detects unusual entitlements compared to department/position peers and mines candidate baseline roles.",
            },
            {
              icon: CheckCircle2,
              title: "Access Certification Campaigns",
              desc: "Launch manager review campaigns with overdue tracking, inline approve/revoke actions, mandatory review commentary, and completion analytics.",
            },
            {
              icon: ScrollText,
              title: "Append-Only Audit & Compliance",
              desc: "Full chronological audit trail of lifecycle changes, approvals, and connector runs with CSV and PDF compliance report exports.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
              >
                <div className="h-9 w-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="mt-4 text-base font-semibold">{feat.title}</h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Joiner-Mover-Leaver Section */}
      <section
        id="jml"
        className="border-y border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Identity Lifecycle Orchestration
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              End-to-end Joiner · Mover · Leaver automation
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 bg-zinc-50/50 dark:bg-zinc-900/40">
              <div className="inline-flex items-center gap-2 text-emerald-600 font-semibold text-sm">
                <UserPlus className="h-4 w-4" />
                01 · JOINER (Day-1 Access)
              </div>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                HR hire or webhook computes required entitlements from department
                and position policies, routes sensitive privileges through
                maker-checker approval, provisions SCIM accounts, and verifies
                readiness with audit evidence.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 bg-zinc-50/50 dark:bg-zinc-900/40">
              <div className="inline-flex items-center gap-2 text-blue-600 font-semibold text-sm">
                <ArrowLeftRight className="h-4 w-4" />
                02 · MOVER (Role &amp; Dept Transfer)
              </div>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                Calculates exact permission deltas between old and target roles,
                schedules immediate revocation of obsolete access so privileges
                never accumulate, and gates elevated access behind approvals.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-6 bg-zinc-50/50 dark:bg-zinc-900/40">
              <div className="inline-flex items-center gap-2 text-red-600 font-semibold text-sm">
                <UserMinus className="h-4 w-4" />
                03 · LEAVER (Zero-Trust Termination)
              </div>
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                Generates a same-day deprovisioning checklist, deactivates every
                SCIM account, retries connector failures, escalates SLA breaches,
                and strictly blocks completion while any active access remains.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Security & Architecture */}
      <section id="security" className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Security &amp; Compliance Invariants
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">
              Deterministic policy enforcement, advisory AI
            </h2>
            <p className="mt-3 text-zinc-600 dark:text-zinc-400">
              AI/ML surfaces peer-group anomalies and role-mining suggestions,
              while all authorization, provisioning, and revocation decisions
              strictly obey deterministic security invariants:
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "A leaver can never be marked COMPLETED while any connected account or grant remains active.",
                "Maker-checker enforcement blocks users from approving their own sensitive access requests.",
                "Idempotency keys prevent duplicate workflows or duplicate active access grants.",
                "Movers automatically mark obsolete permissions PENDING_REVOCATION and clean them up.",
                "Every sensitive access change, approval, and connector run writes an immutable audit event.",
              ].map((rule) => (
                <li key={rule} className="flex items-start gap-2.5">
                  <Lock className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            id="architecture"
            className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              System Architecture &amp; Tech Stack
            </p>
            <div className="mt-4 space-y-3">
              {[
                {
                  icon: Layers,
                  layer: "Frontend UI",
                  tech: "Next.js App Router · React 19 · TypeScript · Tailwind CSS · Recharts · Lucide",
                },
                {
                  icon: Server,
                  layer: "Backend & Workflow API",
                  tech: "Next.js Route Handlers · Zod Validation · JWT HTTP-only RBAC · OpenAPI 3.0",
                },
                {
                  icon: Database,
                  layer: "Database & State Machine",
                  tech: "PostgreSQL · Prisma ORM · Normalized 17-table IAM Schema · Append-only Audit",
                },
                {
                  icon: BrainCircuit,
                  layer: "AI/ML Risk Microservice",
                  tech: "Python · FastAPI · scikit-learn (IsolationForest) · Peer-Group & Role Mining",
                },
                {
                  icon: Plug,
                  layer: "Integrations & DevOps",
                  tech: "SCIM 2.0 Mock Apps · HRIS Webhooks · Docker Compose · GitHub Actions CI",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.layer}
                    className="flex items-start gap-3 rounded-lg border border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/50 p-3"
                  >
                    <Icon className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold">{item.layer}</p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {item.tech}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Product Screenshots Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Product Screenshots
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            Inside the Provisio Enterprise Console
          </h2>
          <p className="mt-3 text-zinc-600 dark:text-zinc-400">
            Actual views from the running application covering governance
            analytics, Joiner-Mover-Leaver orchestration, and AI/ML risk
            intelligence.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              src: "/screenshots/dashboard.png",
              title: "Enterprise Governance Overview",
              caption: "Real-time KPIs, JML lifecycle volume, and risk distribution.",
            },
            {
              src: "/screenshots/employees-lifecycle.png",
              title: "Employees & JML Lifecycle",
              caption: "Directory with Joiner onboarding, Mover transfers, and Leaver actions.",
            },
            {
              src: "/screenshots/workflows.png",
              title: "Durable Workflow State Machine",
              caption: "Step-by-step execution, SCIM failure alerts, and retry controls.",
            },
            {
              src: "/screenshots/risk-intelligence.png",
              title: "AI/ML Risk Intelligence",
              caption: "scikit-learn IsolationForest outlier scoring & role-mining bundles.",
            },
          ].map((shot) => (
            <div
              key={shot.src}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden shadow-xs"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={shot.src}
                alt={shot.title}
                className="w-full h-auto border-b border-zinc-200 dark:border-zinc-800"
              />
              <div className="p-4">
                <h3 className="text-sm font-semibold">{shot.title}</h3>
                <p className="mt-1 text-xs text-zinc-500">{shot.caption}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Contact & Support Section */}
      <section
        id="contact"
        className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Contact &amp; Support
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">
                Enterprise Architecture &amp; Engineering Support
              </h2>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 max-w-xl">
                For architecture reviews, enterprise deployment inquiries, or
                technical support regarding Provisio, reach out directly.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 shrink-0">
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                  <User className="h-3.5 w-3.5 text-blue-600" />
                  Developer
                </div>
                <p className="mt-1.5 text-sm font-semibold">
                  {DEVELOPER_CONFIG.name}
                </p>
              </div>

              <a
                href={DEVELOPER_CONFIG.emailHref}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 hover:border-blue-500 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                  Email
                </div>
                <p className="mt-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 break-all">
                  {DEVELOPER_CONFIG.email}
                </p>
              </a>

              <a
                href={DEVELOPER_CONFIG.mobileHref}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-4 hover:border-blue-500 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                  <Phone className="h-3.5 w-3.5 text-blue-600" />
                  Mobile
                </div>
                <p className="mt-1.5 text-sm font-semibold">
                  {DEVELOPER_CONFIG.mobile}
                </p>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-8 bg-zinc-50 dark:bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-3">
            <ProvisioLogo size="sm" />
            <span>· {DEVELOPER_CONFIG.productTagline}</span>
          </div>
          <p className="font-medium text-zinc-700 dark:text-zinc-300">
            {DEVELOPER_CONFIG.attribution}
          </p>
        </div>
      </footer>
    </div>
  );
}

function KeyRoundIcon(props: React.SVGProps<SVGSVGElement>) {
  return <Lock {...props} />;
}
