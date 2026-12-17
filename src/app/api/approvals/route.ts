import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import type { ApprovalStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    await requirePermission("approvals:read");
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") as ApprovalStatus | null;

    const approvals = await prisma.approval.findMany({
      where: status ? { status } : undefined,
      include: {
        workflow: { select: { id: true, type: true, status: true, summary: true } },
        requester: { select: { id: true, name: true, email: true } },
        approver: { select: { id: true, name: true, email: true } },
        subjectEmployee: {
          select: {
            id: true,
            employeeCode: true,
            firstName: true,
            lastName: true,
            email: true,
            department: { select: { name: true } },
          },
        },
        entitlement: {
          select: {
            id: true,
            code: true,
            name: true,
            sensitivity: true,
            app: { select: { name: true } },
          },
        },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });

    return apiOk({ approvals });
  } catch (err) {
    return handleApiError(err);
  }
}
