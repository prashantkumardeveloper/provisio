import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  apiOk,
  handleApiError,
  parsePagination,
  requirePermission,
} from "@/lib/api/response";
import type { AuditSeverity } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    await requirePermission("audit:read");
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search")?.trim();
    const severity = searchParams.get("severity") as AuditSeverity | null;
    const entityType = searchParams.get("entityType");
    const format = searchParams.get("format");
    const { page, pageSize, skip, take } = parsePagination(searchParams);

    const where = {
      ...(severity ? { severity } : {}),
      ...(entityType ? { entityType } : {}),
      ...(search
        ? {
            OR: [
              { action: { contains: search, mode: "insensitive" as const } },
              { actorEmail: { contains: search, mode: "insensitive" as const } },
              { entityType: { contains: search, mode: "insensitive" as const } },
              { entityId: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    if (format === "csv") {
      await requirePermission("audit:export");
      const allEvents = await prisma.auditEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 1000,
        include: {
          employee: { select: { employeeCode: true, firstName: true, lastName: true } },
        },
      });

      const header = [
        "Timestamp",
        "Action",
        "Severity",
        "Actor",
        "EntityType",
        "EntityId",
        "Employee",
        "Details",
      ].join(",");

      const rows = allEvents.map((e) => {
        const emp = e.employee
          ? `${e.employee.employeeCode} ${e.employee.firstName} ${e.employee.lastName}`
          : "";
        const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
        return [
          esc(e.createdAt.toISOString()),
          esc(e.action),
          esc(e.severity),
          esc(e.actorEmail),
          esc(e.entityType),
          esc(e.entityId),
          esc(emp),
          esc(JSON.stringify(e.details ?? {})),
        ].join(",");
      });

      const csv = [header, ...rows].join("\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="provisio-audit-report.csv"',
        },
      });
    }

    const [items, total] = await Promise.all([
      prisma.auditEvent.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: {
          employee: {
            select: { id: true, employeeCode: true, firstName: true, lastName: true },
          },
        },
      }),
      prisma.auditEvent.count({ where }),
    ]);

    return apiOk({ items, total, page, pageSize });
  } catch (err) {
    return handleApiError(err);
  }
}
