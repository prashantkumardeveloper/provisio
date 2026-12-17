import { NextResponse } from "next/server";
import { DEVELOPER_CONFIG } from "@/config/developer";

export async function GET() {
  const spec = {
    openapi: "3.0.3",
    info: {
      title: "Provisio Enterprise IAM & Access Governance API",
      version: "1.0.0",
      description:
        "REST APIs for Joiner-Mover-Leaver lifecycle orchestration, RBAC access catalog, SCIM 2.0 mock connectors, access reviews, AI/ML risk scoring, and immutable audit trails.",
      contact: {
        name: DEVELOPER_CONFIG.name,
        email: DEVELOPER_CONFIG.email,
      },
    },
    paths: {
      "/api/auth/login": {
        post: {
          tags: ["Authentication"],
          summary: "Authenticate user and issue HTTP-only session JWT",
        },
      },
      "/api/auth/me": {
        get: {
          tags: ["Authentication"],
          summary: "Return current authenticated user profile and RBAC permissions",
        },
      },
      "/api/dashboard": {
        get: {
          tags: ["Analytics"],
          summary: "Get enterprise KPI metrics, risk distribution, and JML analytics",
        },
      },
      "/api/employees": {
        get: { tags: ["Employees"], summary: "List employees with search & pagination" },
        post: { tags: ["Employees"], summary: "Create employee and optionally initiate Joiner workflow" },
      },
      "/api/employees/{id}": {
        get: { tags: ["Employees"], summary: "Get employee detail with Desired vs Actual access comparison" },
      },
      "/api/lifecycle/joiner": {
        post: { tags: ["Lifecycle"], summary: "Initiate idempotent Joiner onboarding workflow" },
      },
      "/api/lifecycle/mover": {
        post: { tags: ["Lifecycle"], summary: "Initiate department/role Mover transition workflow" },
      },
      "/api/lifecycle/leaver": {
        post: { tags: ["Lifecycle"], summary: "Initiate same-day Leaver deprovisioning workflow" },
      },
      "/api/roles": {
        get: { tags: ["Access Catalog"], summary: "List roles and mapped entitlements" },
        post: { tags: ["Access Catalog"], summary: "Create role with entitlement bundle" },
      },
      "/api/entitlements": {
        get: { tags: ["Access Catalog"], summary: "List application entitlements" },
        post: { tags: ["Access Catalog"], summary: "Create new entitlement" },
      },
      "/api/access-grants": {
        get: { tags: ["Access Grants"], summary: "List actual grants (filter excess/expiring/pending_revocation)" },
        post: { tags: ["Access Grants"], summary: "Grant access (creates approval if sensitive)" },
      },
      "/api/orphans": {
        get: { tags: ["Access Grants"], summary: "Detect orphan SCIM accounts without active employees" },
      },
      "/api/workflows": {
        get: { tags: ["Workflows"], summary: "List Joiner/Mover/Leaver workflow instances and steps" },
      },
      "/api/workflows/{id}/retry": {
        post: { tags: ["Workflows"], summary: "Retry failed workflow steps" },
      },
      "/api/approvals": {
        get: { tags: ["Approvals"], summary: "List pending and historical approvals" },
      },
      "/api/approvals/{id}/decide": {
        post: { tags: ["Approvals"], summary: "Approve or reject request (enforces maker-checker)" },
      },
      "/api/connectors": {
        get: { tags: ["SCIM Connectors"], summary: "List mock SCIM 2.0 SaaS apps and connector logs" },
      },
      "/api/scim/v2/{slug}/Users": {
        get: { tags: ["SCIM 2.0"], summary: "SCIM 2.0 ListResponse of app users" },
        post: { tags: ["SCIM 2.0"], summary: "SCIM 2.0 Create User" },
      },
      "/api/webhooks/hris": {
        post: { tags: ["Webhooks"], summary: "Simulated HRIS HIRE/TRANSFER/TERMINATE webhook receiver" },
      },
      "/api/reviews": {
        get: { tags: ["Access Reviews"], summary: "List certification campaigns and review items" },
        post: { tags: ["Access Reviews"], summary: "Launch new access review campaign" },
      },
      "/api/risk": {
        get: { tags: ["Risk Intelligence"], summary: "Get peer-group risk findings and ML role-mining suggestions" },
      },
      "/api/risk/analyze": {
        post: { tags: ["Risk Intelligence"], summary: "Run live Python FastAPI scikit-learn risk scan" },
      },
      "/api/audit": {
        get: { tags: ["Audit"], summary: "Query append-only audit trail or export CSV" },
      },
    },
  };
  return NextResponse.json(spec);
}
