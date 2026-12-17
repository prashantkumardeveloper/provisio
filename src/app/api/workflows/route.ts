import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";
import type { WorkflowStatus, WorkflowType } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    await requirePermission("workflows:read");
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") as WorkflowType | null;
    const status = searchParams.get("status") as WorkflowStatus | null;

    const workflows = await prisma.workflowInstance.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            email: true,
            status: true,
            department: { select: { name: true } },
            position: { select: { title: true } },
          },
        },
        steps: { orderBy: { stepOrder: "asc" } },
        approvals: {
          include: {
            entitlement: { select: { code: true, name: true, sensitivity: true } },
          },
        },
        connectorRuns: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { app: { select: { name: true, slug: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return apiOk({ workflows });
  } catch (err) {
    return handleApiError(err);
  }
}
