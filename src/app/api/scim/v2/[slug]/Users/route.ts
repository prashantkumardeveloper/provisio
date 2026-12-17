import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const app = await prisma.connectedApp.findUnique({
    where: { slug },
    include: { accounts: true },
  });
  if (!app) {
    return NextResponse.json(
      { schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"], status: "404", detail: "App not found" },
      { status: 404 }
    );
  }

  if (app.simulateFailure) {
    return NextResponse.json(
      {
        schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
        status: "503",
        detail: `Simulated failure active on mock SCIM app ${app.name}`,
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    schemas: ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
    totalResults: app.accounts.length,
    mockIntegration: true,
    Resources: app.accounts.map((acc) => ({
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
      id: acc.externalId,
      userName: acc.username,
      displayName: acc.displayName,
      emails: [{ value: acc.email, primary: true }],
      active: acc.status === "ACTIVE",
      groups: acc.groups.map((g) => ({ display: g })),
    })),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const app = await prisma.connectedApp.findUnique({ where: { slug } });
  if (!app) {
    return NextResponse.json({ status: "404", detail: "App not found" }, { status: 404 });
  }
  if (app.simulateFailure) {
    return NextResponse.json(
      {
        schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
        status: "503",
        detail: `Simulated SCIM 503 failure on ${app.name}`,
      },
      { status: 503 }
    );
  }

  const body = await req.json();
  const userName = String(body.userName || "").trim();
  const email = String(body.emails?.[0]?.value || body.email || `${userName}@provisio.io`);
  const displayName = String(body.displayName || userName);
  const externalId = String(body.externalId || `scim-${slug}-${Date.now()}`);
  const groups: string[] = Array.isArray(body.groups) ? body.groups : [];

  if (!userName) {
    return NextResponse.json({ status: "400", detail: "userName is required" }, { status: 400 });
  }

  const account = await prisma.connectedAppAccount.create({
    data: {
      appId: app.id,
      externalId,
      username: userName,
      email,
      displayName,
      status: body.active === false ? "DEACTIVATED" : "ACTIVE",
      groups,
    },
  });

  await prisma.connectorRun.create({
    data: {
      appId: app.id,
      operation: "CREATE_USER",
      status: "SUCCESS",
      httpStatus: 201,
      durationMs: 28,
      requestPayload: body,
      responsePayload: { id: account.externalId, active: true, mockIntegration: true },
    },
  });

  return NextResponse.json(
    {
      schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
      id: account.externalId,
      userName: account.username,
      displayName: account.displayName,
      active: account.status === "ACTIVE",
      groups: account.groups,
      mockIntegration: true,
    },
    { status: 201 }
  );
}
