import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string; externalId: string }> }
) {
  const { slug, externalId } = await context.params;
  const app = await prisma.connectedApp.findUnique({ where: { slug } });
  if (!app) return NextResponse.json({ status: "404" }, { status: 404 });

  const account = await prisma.connectedAppAccount.findUnique({
    where: { appId_externalId: { appId: app.id, externalId } },
  });
  if (!account) return NextResponse.json({ status: "404" }, { status: 404 });

  return NextResponse.json({
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: account.externalId,
    userName: account.username,
    displayName: account.displayName,
    emails: [{ value: account.email, primary: true }],
    active: account.status === "ACTIVE",
    groups: account.groups,
    mockIntegration: true,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string; externalId: string }> }
) {
  const { slug, externalId } = await context.params;
  const app = await prisma.connectedApp.findUnique({ where: { slug } });
  if (!app) return NextResponse.json({ status: "404" }, { status: 404 });

  if (app.simulateFailure) {
    return NextResponse.json(
      {
        schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
        status: "503",
        detail: `Simulated failure on ${app.name}`,
      },
      { status: 503 }
    );
  }

  const account = await prisma.connectedAppAccount.findUnique({
    where: { appId_externalId: { appId: app.id, externalId } },
  });
  if (!account) return NextResponse.json({ status: "404" }, { status: 404 });

  const body = await req.json();
  const nextActive = typeof body.active === "boolean" ? body.active : account.status === "ACTIVE";
  const nextGroups = Array.isArray(body.groups) ? body.groups : account.groups;

  const updated = await prisma.connectedAppAccount.update({
    where: { id: account.id },
    data: {
      status: nextActive ? "ACTIVE" : "DEACTIVATED",
      groups: nextActive ? nextGroups : [],
      displayName: body.displayName ?? account.displayName,
      lastSyncedAt: new Date(),
    },
  });

  await prisma.connectorRun.create({
    data: {
      appId: app.id,
      employeeId: account.employeeId,
      operation: nextActive ? "UPDATE_USER" : "DEACTIVATE_USER",
      status: "SUCCESS",
      httpStatus: 200,
      durationMs: 24,
      requestPayload: body,
      responsePayload: { id: updated.externalId, active: nextActive },
    },
  });

  return NextResponse.json({
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    id: updated.externalId,
    active: updated.status === "ACTIVE",
    groups: updated.groups,
    mockIntegration: true,
  });
}
