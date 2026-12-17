import { prisma } from "@/lib/db";
import { getRolePermissions } from "@/lib/auth/rbac";
import { apiOk, handleApiError, requireSession } from "@/lib/api/response";

export async function GET() {
  try {
    const session = await requireSession();
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        employeeId: true,
        createdAt: true,
        employee: {
          select: {
            employeeCode: true,
            department: { select: { name: true } },
            position: { select: { title: true } },
            location: true,
          },
        },
      },
    });

    return apiOk({
      user,
      permissions: getRolePermissions(session.role),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
