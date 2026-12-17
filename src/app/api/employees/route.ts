import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  apiCreated,
  apiOk,
  handleApiError,
  parsePagination,
  requirePermission,
} from "@/lib/api/response";
import { initiateJoinerWorkflow } from "@/lib/workflow/engine";
import { recordAuditEvent } from "@/lib/audit";
import type { EmployeeStatus } from "@prisma/client";

const createEmployeeSchema = z.object({
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  email: z.string().email(),
  departmentId: z.string().min(1),
  positionId: z.string().min(1),
  managerId: z.string().optional().nullable(),
  location: z.string().optional(),
  hireDate: z.string().optional(),
  triggerOnboarding: z.boolean().optional().default(true),
  roleId: z.string().optional().nullable(),
  idempotencyKey: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requirePermission("employees:read");
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim();
    const status = searchParams.get("status") as EmployeeStatus | null;
    const departmentId = searchParams.get("departmentId");
    const { page, pageSize, skip, take } = parsePagination(searchParams);

    const where = {
      ...(status ? { status } : {}),
      ...(departmentId ? { departmentId } : {}),
      ...(search
        ? {
            OR: [
              { firstName: { contains: search, mode: "insensitive" as const } },
              { lastName: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
              { employeeCode: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: {
          department: { select: { id: true, name: true, code: true } },
          position: { select: { id: true, title: true, level: true } },
          manager: { select: { id: true, firstName: true, lastName: true } },
          _count: {
            select: {
              accessGrants: { where: { status: "ACTIVE" } },
              appAccounts: { where: { status: "ACTIVE" } },
            },
          },
        },
      }),
      prisma.employee.count({ where }),
    ]);

    return apiOk({ items, total, page, pageSize });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("employees:write");
    const body = await req.json();
    const data = createEmployeeSchema.parse(body);

    const count = await prisma.employee.count();
    const employeeCode = `EMP-${1001 + count + Math.floor(Math.random() * 90)}`;

    const employee = await prisma.employee.create({
      data: {
        employeeCode,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email.toLowerCase().trim(),
        departmentId: data.departmentId,
        positionId: data.positionId,
        managerId: data.managerId ?? null,
        location: data.location || "Remote",
        status: "PRE_HIRE",
        hireDate: data.hireDate ? new Date(data.hireDate) : new Date(),
      },
      include: {
        department: true,
        position: true,
      },
    });

    await recordAuditEvent({
      actorUserId: session.userId,
      actorEmail: session.email,
      action: "EMPLOYEE_CREATED",
      entityType: "Employee",
      entityId: employee.id,
      employeeId: employee.id,
      details: {
        employeeCode: employee.employeeCode,
        department: employee.department.name,
        position: employee.position.title,
      },
    });

    let workflow = null;
    if (data.triggerOnboarding) {
      const res = await initiateJoinerWorkflow({
        employeeId: employee.id,
        roleId: data.roleId,
        actor: { userId: session.userId, email: session.email },
        idempotencyKey: data.idempotencyKey,
      });
      workflow = res.workflow;
    }

    return apiCreated({ employee, workflow });
  } catch (err) {
    return handleApiError(err);
  }
}
