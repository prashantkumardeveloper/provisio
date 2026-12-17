import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  apiCreated,
  apiOk,
  handleApiError,
  requirePermission,
} from "@/lib/api/response";

const createDeptSchema = z.object({
  code: z.string().min(2).max(16),
  name: z.string().min(2).max(80),
  description: z.string().optional(),
  costCenter: z.string().optional(),
});

export async function GET() {
  try {
    await requirePermission("employees:read");
    const [departments, positions] = await Promise.all([
      prisma.department.findMany({
        include: {
          manager: { select: { id: true, firstName: true, lastName: true } },
          _count: { select: { employees: true, positions: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.position.findMany({
        include: {
          department: { select: { id: true, name: true } },
          defaultRole: { select: { id: true, name: true, code: true } },
        },
        orderBy: { title: "asc" },
      }),
    ]);

    return apiOk({ departments, positions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission("employees:write");
    const body = await req.json();
    const data = createDeptSchema.parse(body);

    const dept = await prisma.department.create({
      data: {
        code: data.code.toUpperCase(),
        name: data.name,
        description: data.description,
        costCenter: data.costCenter,
      },
    });
    return apiCreated(dept);
  } catch (err) {
    return handleApiError(err);
  }
}
