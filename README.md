<div align="center">

![Provisio Banner](docs/images/banner.svg)

# Provisio

**Intelligent Identity Lifecycle & Access Governance Platform**

[![Vercel Deployment](https://img.shields.io/badge/Vercel-Live%20Production-000000?logo=vercel&logoColor=white)](https://provisio-sage-tau.vercel.app)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20App-2563EB?logo=google-chrome&logoColor=white)](https://provisio-sage-tau.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Python](https://img.shields.io/badge/Python-FastAPI%20%2B%20scikit--learn-3776AB?logo=python&logoColor=white)](https://provisio-ml.vercel.app/health)
[![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma)](https://www.prisma.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

### 🚀 Live Application: https://provisio-sage-tau.vercel.app

[Open Provisio](https://provisio-sage-tau.vercel.app) · [GitHub Repository](https://github.com/prashantkumardeveloper/provisio) · [ML Service Health](https://provisio-ml.vercel.app/health)

[Live Deployment](#-live-production-deployment) · [Architecture](#system-architecture) · [JML Workflows](#joiner-mover-leaver-workflows) · [API Reference](#api-documentation) · [Demo Credentials](#demo-credentials) · [Contact & Support](#developer-information--contact-support)

</div>

---

## 🌐 Live Production Deployment

Provisio is deployed and publicly accessible in production:

| Component | Details |
| :--- | :--- |
| **Production URL** | https://provisio-sage-tau.vercel.app |
| **Hosting** | Vercel (Next.js App Router, `iad1`) |
| **Database** | Neon PostgreSQL (Prisma ORM, `0001_init` migrated & seeded) |
| **AI/ML Service** | FastAPI + scikit-learn ([`https://provisio-ml.vercel.app`](https://provisio-ml.vercel.app/health)) |
| **Deployment Branch** | `main` |
| **Latest Deployed Commit** | `12c0f6d` |

**Production-Verified Capabilities:**
- Authentication (`HttpOnly`, `Secure`, `SameSite=Lax` JWT session cookies) and 5-role RBAC enforcement (`ADMIN`, `HR`, `MANAGER`, `SECURITY_ANALYST`, `EMPLOYEE`).
- Joiner, Mover, and Leaver durable workflow state machine with maker-checker approval restrictions, idempotency, connector failure handling, and retry recovery.
- **SCIM 2.0 Mock Connectors** (`Provisio Mail`, `Provisio CRM`, `Provisio Project Workspace`), simulated HRIS webhooks, and console/table email notification abstractions *(all third-party SaaS and HRIS integrations are clearly identified as simulated mock implementations)*.
- Access review certification campaigns, append-only audit logs with CSV/PDF export, and live Python FastAPI + scikit-learn AI/ML risk analysis.

---

## Introduction

**Provisio** is a full-stack enterprise **Identity Lifecycle Management (ILM)** and **Identity Governance & Administration (IGA)** SaaS platform built from the ground up. It automates employee onboarding (**Joiner**), role and department transfers (**Mover**), and same-day offboarding (**Leaver**) while enforcing zero-trust access approvals, SCIM 2.0 provisioning, periodic access reviews, AI/ML peer-group anomaly detection, and immutable audit compliance.

---

## Problem Statement

Modern enterprises struggle with fragmented identity and access operations:
- **Slow Day-1 Onboarding:** New hires wait days for IT tickets across email, CRM, and engineering tools.
- **Privilege Creep (Movers):** Employees transferring across departments accumulate old permissions indefinitely instead of having obsolete access revoked.
- **Orphan & Lingering Accounts (Leavers):** Incomplete offboarding leaves active SaaS accounts behind when an upstream connector fails silently.
- **Blind Access Reviews:** Managers rubber-stamp access certifications without peer-group context or anomaly visibility.
- **Weak Audit Evidence:** Manual spreadsheets cannot prove *who approved what*, *when access was revoked*, or *why a privilege was granted*.

## Proposed Solution

Provisio centralizes identity governance around a **PostgreSQL-backed durable workflow engine**, strict separation of **Desired Access vs. Actual Access**, **SCIM 2.0 connector orchestration**, and an **advisory Python FastAPI + scikit-learn Risk Intelligence service**. Every sensitive decision enforces deterministic **Maker-Checker** controls and writes to an append-only audit ledger.

---

## Key Features

- **Role-Based Authentication & Security:** Scrypt password hashing, HMAC-SHA256 JWT HTTP-only session cookies, route-level middleware protection, and 5 RBAC personas (`ADMIN`, `HR`, `MANAGER`, `SECURITY_ANALYST`, `EMPLOYEE`).
- **Enterprise Governance Dashboard:** Real-time KPIs (total/active employees, onboarding, transfers, offboarding, pending approvals, excess access, orphan accounts) and Recharts analytics.
- **Joiner · Mover · Leaver Orchestration:**
  - **Joiner:** Calculates role/department entitlements, gates sensitive privileges for approval, provisions SCIM accounts, verifies readiness, and records audit evidence.
  - **Mover:** Computes old-vs-new permission deltas, marks obsolete grants `PENDING_REVOCATION` (never retained indefinitely), requires approval for elevated target access, and logs full transition history.
  - **Leaver:** Generates same-day deprovisioning checklists, deactivates SCIM accounts, tracks failures, supports retries and SLA escalations, and **strictly blocks completion while any active account or grant remains**.
- **Access Management & Drift Governance:** CRUD role bundles, entitlement sensitivity tiers (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`), Desired vs. Actual comparison, expiring grants, excess access detection, and orphan account remediation.
- **SCIM 2.0 Mock Connectors:** Simulated `Provisio Mail`, `Provisio CRM`, and `Provisio Project Workspace` integrations (`/api/scim/v2/[slug]/Users`) with health telemetry, request/response logging, and toggleable **503 Failure** & **Slow-Response** testing modes.
- **Access Review Campaigns:** Launch certification campaigns assigned to managers with overdue indicators, inline certify/revoke actions, review comments, and automated revocation.
- **AI/ML Risk Intelligence (Advisory Only):** Python FastAPI + scikit-learn `IsolationForest` outlier detection, hybrid rule + ML risk scoring, peer-group support explanations, and role-mining policy bundle suggestions.
- **Immutable Audit & Compliance:** Append-only audit events with search, severity filtering, **CSV** export, and **PDF** report export.

---

## Application Screenshots

> Captured directly from the running Provisio Next.js + PostgreSQL + FastAPI stack.

### Enterprise Landing Page
![Provisio Landing Page](public/screenshots/landing-page.png)

### Governance Dashboard
![Provisio Governance Dashboard](public/screenshots/dashboard.png)

### Employees & Joiner-Mover-Leaver Lifecycle
![Provisio Employees and JML Lifecycle](public/screenshots/employees-lifecycle.png)

### Access Catalog & Governance
![Provisio Access Management](public/screenshots/access-management.png)

### AI/ML Risk Intelligence & Role Mining
![Provisio AI/ML Risk Intelligence](public/screenshots/risk-intelligence.png)

### Durable Workflow State Machine
![Provisio Workflow Engine](public/screenshots/workflows.png)

---

## System Architecture

![Provisio System Architecture](docs/images/architecture.svg)

```mermaid
flowchart TB
    UI["Next.js App Router UI (React · Tailwind · Recharts)"] --> API["Next.js REST API & RBAC Layer"]
    HRIS["Simulated HRIS Webhook (/api/webhooks/hris)"] --> API
    API --> FSM["Durable JML Workflow Engine (PostgreSQL)"]
    FSM --> SCIM["SCIM 2.0 Mock Connectors (Mail · CRM · Workspace)"]
    API --> ML["Python FastAPI + scikit-learn Risk Engine"]
    FSM --> DB[("PostgreSQL + Prisma ORM")]
    API --> DB
    FSM --> AUDIT["Append-Only Audit Trail & Notifications"]
```

---

## Joiner-Mover-Leaver Workflows

![Provisio JML Workflow Diagram](docs/images/jml-workflow.svg)

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> IN_PROGRESS: Compute Desired Entitlements / Delta
    IN_PROGRESS --> AWAITING_APPROVAL: Sensitive Scope Requires Approval
    IN_PROGRESS --> PROVISIONING: Auto-Approved Policy
    AWAITING_APPROVAL --> PROVISIONING: Maker-Checker Approved
    AWAITING_APPROVAL --> FAILED: Rejected
    PROVISIONING --> VERIFYING: SCIM 2.0 Sync Complete
    PROVISIONING --> FAILED: SCIM Connector Error (Retryable)
    VERIFYING --> COMPLETED: Zero Policy Violations / Audit Evidence Saved
    VERIFYING --> FAILED: Leaver Still Has Active Access (Escalated)
    FAILED --> PROVISIONING: Retry Triggered
```

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts |
| **Backend & Auth** | Next.js Route Handlers, Zod, `jose` JWT HTTP-Only Sessions, Scrypt Password Hashing, OpenAPI 3.0 |
| **Database** | PostgreSQL 16, Prisma ORM, Normalized 17-Table IAM Schema, Embedded PGlite Wire Server (`db:local`) |
| **AI / ML** | Python, FastAPI, scikit-learn (`IsolationForest`), NumPy, Pydantic |
| **Integrations** | SCIM 2.0 Mock SaaS Apps (`Provisio Mail`, `Provisio CRM`, `Provisio Project Workspace`), HRIS Webhooks |
| **Testing & CI** | Vitest (Unit & PostgreSQL Integration), Pytest (ML Engine), Docker, Docker Compose, GitHub Actions |

---

## Folder Structure

```text
Provisio/
├── .github/workflows/ci.yml        # GitHub Actions CI (typecheck, lint, tests, ML pytest, build)
├── docs/images/                    # Project banner, diagrams, and real application screenshots
├── ml-service/                     # Python FastAPI + scikit-learn Risk Intelligence service
│   ├── app/main.py                 # IsolationForest peer-group analysis & role mining
│   ├── tests/test_risk_engine.py   # Pytest verification suite
│   ├── Dockerfile
│   └── requirements.txt
├── prisma/
│   ├── schema.prisma               # Normalized PostgreSQL schema (17 models)
│   ├── migrations/0001_init/       # Production SQL migration
│   └── seed.ts                     # Realistic enterprise demo seed
├── scripts/
│   └── local-pg.ts                 # Embedded PostgreSQL wire server for zero-Docker local dev
├── src/
│   ├── app/
│   │   ├── page.tsx                # Landing page + Contact & Support section
│   │   ├── login/page.tsx          # Authentication + 1-click demo accounts
│   │   ├── dashboard/              # Protected enterprise console modules
│   │   └── api/                    # Documented REST APIs + SCIM 2.0 + HRIS webhook + OpenAPI
│   ├── components/                 # Reusable UI primitives, AppShell, ThemeProvider, Toast
│   ├── config/                     # Centralized developer.ts & env.ts configuration
│   ├── lib/
│   │   ├── access/                 # Desired vs. Actual comparison & orphan detection
│   │   ├── auth/                   # Scrypt, JWT session, RBAC, Maker-Checker guards
│   │   ├── notifications/          # In-app + email notification abstraction
│   │   ├── risk/                   # FastAPI ML client & deterministic fallback
│   │   ├── scim/                   # SCIM 2.0 connector execution & fault injection
│   │   └── workflow/               # Durable JML state machine engine
│   └── middleware.ts               # Protected route enforcement
├── tests/                          # Vitest unit & live PostgreSQL integration tests
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## Database Architecture

Provisio separates **Desired Access** (derived from `employees` -> `employee_roles` / `positions` -> `role_entitlements`) from **Actual Access** (`access_grants` and `connected_app_accounts`):
- **Core Directory:** `users`, `departments`, `positions`, `employees`
- **Access Governance:** `roles`, `connected_apps`, `entitlements`, `role_entitlements`, `employee_roles`, `access_grants`, `connected_app_accounts`
- **Workflow & Approvals:** `workflow_instances` (unique `idempotencyKey`), `workflow_steps`, `approvals`, `connector_runs`
- **Reviews, Risk & Audit:** `review_campaigns`, `review_items`, `risk_findings`, `audit_events` (append-only), `notifications`

---

## API Documentation

Interactive OpenAPI 3.0 JSON specification is served at:
- `GET /api/openapi.json`

Key endpoint groups:
- **Auth:** `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/profile`
- **Dashboard & Directory:** `GET /api/dashboard`, `GET/POST /api/employees`, `GET /api/employees/:id`, `GET/POST /api/departments`
- **Lifecycle:** `POST /api/lifecycle/joiner`, `POST /api/lifecycle/mover`, `POST /api/lifecycle/leaver`
- **Access Catalog:** `GET/POST /api/roles`, `PATCH/DELETE /api/roles/:id`, `GET/POST /api/entitlements`, `GET/POST /api/access-grants`, `DELETE /api/access-grants/:id`, `GET /api/orphans`, `POST /api/orphans/:id/remediate`
- **Workflows & Approvals:** `GET /api/workflows`, `POST /api/workflows/:id/retry`, `POST /api/workflows/scan-deadlines`, `GET /api/approvals`, `POST /api/approvals/:id/decide`
- **SCIM 2.0 & Webhooks:** `GET /api/connectors`, `PATCH /api/connectors/:slug`, `GET/POST /api/scim/v2/:slug/Users`, `GET/PATCH /api/scim/v2/:slug/Users/:externalId`, `POST /api/webhooks/hris`
- **Reviews, Risk & Audit:** `GET/POST /api/reviews`, `POST /api/reviews/items/:id/decide`, `GET /api/risk`, `POST /api/risk/analyze`, `PATCH /api/risk/:id`, `GET /api/audit` (`?format=csv`)

---

## AI/ML Risk Intelligence

The `ml-service/` FastAPI service uses **scikit-learn `IsolationForest`** over an employee-by-entitlement & department feature matrix combined with deterministic peer-group statistics:
1. **Peer-Group Analysis:** Groups employees by `(department, position)` (falling back to department) and computes exact peer adoption percentages (`peer_support_pct`).
2. **Anomaly Scoring:** Combines sensitivity weights + rarity penalties + access-drift penalties with normalized `IsolationForest` outlier scores.
3. **Explainability:** Generates human-readable explanations (e.g., *"Only 1 of 4 peers (25.0%) in Software Engineer hold 'CRM Global Super Admin'"*).
4. **Role Mining:** Identifies entitlements with $\ge 60\%$ peer adoption as candidate baseline role bundles and $\le 35\%$ as outlier candidates to prune.
5. **Advisory Boundary:** AI/ML never auto-grants or auto-revokes access; deterministic policies and maker-checker approvals govern all changes.

---

## Security Features & Invariants

1. **Zero-Trust Leaver Lock:** A `LEAVER` workflow can **never** be marked `COMPLETED` while any `ConnectedAppAccount` or `AccessGrant` remains active.
2. **Maker-Checker Enforcement:** Requesters and subject employees are blocked (`403 Forbidden`) from approving their own sensitive access requests.
3. **Idempotency & Duplicate Prevention:** Workflow `idempotencyKey` and active-grant uniqueness checks prevent duplicate provisioning on retries or duplicate HRIS webhooks.
4. **Mover Cleanup:** Obsolete permissions from previous roles are immediately marked `PENDING_REVOCATION` with scheduled deadlines and revoked on transition completion.
5. **Append-Only Audit Trail:** Every authentication attempt, lifecycle transition, approval decision, SCIM failure, and revocation emits an `AuditEvent`.

---

## Installation & Local Setup

### Prerequisites
- Node.js 20+ (tested on Node 25)
- Python 3.11+ (for FastAPI ML service)
- PostgreSQL 16 (or use the built-in zero-Docker `npm run db:local` PGlite server, or `docker compose up`)

### 1. Clone & Configure Environment
```bash
git clone https://github.com/prashantkumardeveloper/provisio.git
cd provisio
cp .env.example .env
npm install
```

### 2. Start PostgreSQL & Initialize Database
Option A — **Zero-Docker Local PostgreSQL** (uses embedded PostgreSQL wire server on `127.0.0.1:5432`):
```bash
npm run db:local
```
*(In `.env`, append `?schema=public&sslmode=disable&connection_limit=1&pgbouncer=true` to `DATABASE_URL` when using `db:local`.)*

Option B — **Docker Compose** (starts PostgreSQL, FastAPI ML Service, and Next.js):
```bash
docker compose up --build
```

Run migrations & seed realistic enterprise demo data:
```bash
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

### 3. Start Python FastAPI ML Service
```bash
cd ml-service
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

### 4. Run Next.js Application
```bash
npm run dev
# Or production mode:
npm run build && npm run start
```
Open [http://localhost:3000](http://localhost:3000).

---

## Vercel Deployment Prerequisites (Not Deployed)

Provisio is configured to build cleanly on Vercel (`postinstall` + `build` run `prisma generate`, no hardcoded `localhost` in production logic):
1. **Managed PostgreSQL:** Provision a pooled PostgreSQL database (Neon, Supabase, RDS, or Vercel Postgres) and set `DATABASE_URL` in Vercel Project Environment Variables. Run `npx prisma migrate deploy` and `npm run db:seed` against that database.
2. **Required Secrets:** Set `AUTH_SECRET` (minimum 32 random bytes) and `HRIS_WEBHOOK_SECRET` in Vercel Environment Variables. In `NODE_ENV=production`, Provisio fails closed if either secret is missing.
3. **Python FastAPI ML Service (`ml-service/`):** Vercel Node.js serverless functions host the Next.js frontend and REST APIs. Deploy `ml-service/` separately (e.g., Docker container on Render, Railway, Fly.io, or Cloud Run) and set `ML_SERVICE_URL` in Vercel to that service URL. If `ML_SERVICE_URL` is left unset on Vercel, Provisio automatically skips local loopback calls and uses the deterministic peer-group scoring fallback without timeouts.
4. **CORS (Optional):** If calling `/api/*` from an external origin with credentials, set `ALLOWED_ORIGIN` to the exact origin URL (never `*` with credentials).

---

## Running Tests

```bash
# Typecheck & Lint
npm run typecheck
npm run lint

# Vitest Unit Tests
npm test

# Full End-to-End Lifecycle & PostgreSQL Security Invariant Tests
RUN_DB_TESTS=1 npm test

# Python ML Service Tests
ml-service/.venv/Scripts/python -m pytest -c ml-service/pytest.ini ml-service/tests -v
```

---

## Demo Credentials

All demo accounts share password: **`Provisio@2026`** (one-click role selector is also available on `/login`):

| Role | Email | Capabilities |
| :--- | :--- | :--- |
| **Admin** | `admin@provisio.io` | Full system administration, RBAC, workflows, SCIM fault sim, audit |
| **HR** | `hr@provisio.io` | Employee onboarding (Joiner), transfers (Mover), offboarding (Leaver) |
| **Manager** | `manager@provisio.io` | Team approvals, department transfers, access certification reviews |
| **Security Analyst** | `security@provisio.io` | AI/ML risk scans, sensitive approvals, SCIM connectors, CSV/PDF audit |
| **Employee** | `employee@provisio.io` | Read-only governance dashboard & personal access visibility |

---

## Future Improvements

- Real SAML 2.0 / OIDC SSO enterprise identity provider integration (Okta, Microsoft Entra ID).
- Real third-party SaaS SCIM connectors (Slack, GitHub Enterprise, AWS IAM Identity Center) using encrypted secrets vaulting.
- Temporal / BullMQ distributed worker queues for multi-region high-volume HRIS bursts.
- Automated Just-in-Time (JIT) time-bound privilege elevation via Slack/Teams bot approvals.

---

## Developer Information & Contact Support

- **Developer:** Prashant Kumar
- **Email:** [developer.prashant.kumar@gmail.com](mailto:developer.prashant.kumar@gmail.com)
- **Mobile:** [+91 8102985206](tel:+918102985206)
- **GitHub:** [@prashantkumardeveloper](https://github.com/prashantkumardeveloper)

---

<div align="center">
<sub>Designed &amp; Developed by Prashant Kumar</sub>
</div>
