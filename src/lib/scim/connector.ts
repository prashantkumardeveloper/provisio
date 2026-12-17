import { prisma } from "@/lib/db";
import type {
  ConnectedApp,
  ConnectorOperation,
  Employee,
  Prisma,
} from "@prisma/client";

export interface ScimOperationResult {
  success: boolean;
  httpStatus: number;
  durationMs: number;
  externalId?: string;
  errorMessage?: string;
  runId: string;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function executeScimOperation(params: {
  app: ConnectedApp;
  operation: ConnectorOperation;
  employee?: Employee | null;
  workflowId?: string | null;
  groups?: string[];
  attempt?: number;
  idempotencyKey?: string;
  forceFailure?: boolean;
}): Promise<ScimOperationResult> {
  const started = Date.now();
  const attempt = params.attempt ?? 1;

  // Simulated slow-response mode
  if (params.app.simulateSlowMs > 0) {
    await sleep(Math.min(params.app.simulateSlowMs, 5000));
  }

  const shouldFail = params.forceFailure ?? params.app.simulateFailure;
  const employee = params.employee;
  const externalId = employee
    ? `scim-${params.app.slug}-${employee.employeeCode.toLowerCase()}`
    : `scim-${params.app.slug}-unknown`;
  const username = employee ? employee.email.split("@")[0] : "unknown";

  const requestPayload = {
    schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
    externalId,
    userName: username,
    displayName: employee
      ? `${employee.firstName} ${employee.lastName}`
      : undefined,
    emails: employee ? [{ value: employee.email, primary: true }] : [],
    active: params.operation !== "DEACTIVATE_USER",
    groups: params.groups ?? [],
  };

  if (shouldFail) {
    const durationMs = Date.now() - started;
    const errorMessage = `Simulated SCIM 2.0 failure from ${params.app.name} (HTTP 503 Service Unavailable)`;
    const run = await prisma.connectorRun.create({
      data: {
        appId: params.app.id,
        workflowId: params.workflowId ?? null,
        employeeId: employee?.id ?? null,
        operation: params.operation,
        status: "FAILED",
        idempotencyKey: params.idempotencyKey ?? null,
        requestPayload: requestPayload as Prisma.InputJsonValue,
        responsePayload: {
          schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
          status: "503",
          detail: errorMessage,
          mockIntegration: true,
        } as Prisma.InputJsonValue,
        httpStatus: 503,
        durationMs,
        attempt,
        errorMessage,
      },
    });

    await prisma.connectedApp.update({
      where: { id: params.app.id },
      data: {
        healthStatus: "DEGRADED",
        lastHealthCheck: new Date(),
      },
    });

    return {
      success: false,
      httpStatus: 503,
      durationMs,
      externalId,
      errorMessage,
      runId: run.id,
    };
  }

  // Execute actual state change on ConnectedAppAccount
  let responsePayload: Record<string, unknown> = {};
  let httpStatus = 200;

  if (employee) {
    if (
      params.operation === "CREATE_USER" ||
      params.operation === "UPDATE_USER" ||
      params.operation === "UPDATE_GROUPS"
    ) {
      const existing = await prisma.connectedAppAccount.findUnique({
        where: {
          appId_externalId: {
            appId: params.app.id,
            externalId,
          },
        },
      });

      const account = existing
        ? await prisma.connectedAppAccount.update({
            where: { id: existing.id },
            data: {
              employeeId: employee.id,
              email: employee.email,
              displayName: `${employee.firstName} ${employee.lastName}`,
              status: "ACTIVE",
              groups: params.groups ?? existing.groups,
              lastSyncedAt: new Date(),
            },
          })
        : await prisma.connectedAppAccount.create({
            data: {
              appId: params.app.id,
              employeeId: employee.id,
              externalId,
              username,
              email: employee.email,
              displayName: `${employee.firstName} ${employee.lastName}`,
              status: "ACTIVE",
              groups: params.groups ?? [],
              lastSyncedAt: new Date(),
            },
          });

      httpStatus = existing ? 200 : 201;
      responsePayload = {
        schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
        id: account.externalId,
        userName: account.username,
        active: true,
        groups: account.groups,
        mockIntegration: true,
      };
    } else if (params.operation === "DEACTIVATE_USER") {
      await prisma.connectedAppAccount.updateMany({
        where: {
          appId: params.app.id,
          employeeId: employee.id,
        },
        data: {
          status: "DEACTIVATED",
          groups: [],
          lastSyncedAt: new Date(),
        },
      });

      httpStatus = 200;
      responsePayload = {
        schemas: ["urn:ietf:params:scim:schemas:core:2.0:User"],
        id: externalId,
        active: false,
        groups: [],
        mockIntegration: true,
      };
    } else if (params.operation === "GET_USER") {
      const account = await prisma.connectedAppAccount.findFirst({
        where: { appId: params.app.id, employeeId: employee.id },
      });
      httpStatus = account ? 200 : 404;
      responsePayload = account
        ? {
            id: account.externalId,
            userName: account.username,
            active: account.status === "ACTIVE",
            groups: account.groups,
            mockIntegration: true,
          }
        : { status: "404", detail: "Account not found" };
    }
  }

  const durationMs = Date.now() - started;
  const run = await prisma.connectorRun.create({
    data: {
      appId: params.app.id,
      workflowId: params.workflowId ?? null,
      employeeId: employee?.id ?? null,
      operation: params.operation,
      status: "SUCCESS",
      idempotencyKey: params.idempotencyKey ?? null,
      requestPayload: requestPayload as Prisma.InputJsonValue,
      responsePayload: responsePayload as Prisma.InputJsonValue,
      httpStatus,
      durationMs,
      attempt,
    },
  });

  await prisma.connectedApp.update({
    where: { id: params.app.id },
    data: {
      healthStatus: params.app.simulateSlowMs > 1000 ? "DEGRADED" : "HEALTHY",
      lastHealthCheck: new Date(),
    },
  });

  return {
    success: true,
    httpStatus,
    durationMs,
    externalId,
    runId: run.id,
  };
}
