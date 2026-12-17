import { prisma } from "@/lib/db";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";

export async function GET() {
  try {
    await requirePermission("connectors:read");
    const [apps, recentRuns] = await Promise.all([
      prisma.connectedApp.findMany({
        include: {
          _count: {
            select: {
              accounts: { where: { status: "ACTIVE" } },
              entitlements: true,
              connectorRuns: true,
            },
          },
          accounts: {
            include: {
              employee: {
                select: {
                  id: true,
                  employeeCode: true,
                  firstName: true,
                  lastName: true,
                  status: true,
                },
              },
            },
            orderBy: { lastSyncedAt: "desc" },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.connectorRun.findMany({
        take: 40,
        orderBy: { createdAt: "desc" },
        include: {
          app: { select: { name: true, slug: true } },
          employee: { select: { firstName: true, lastName: true, employeeCode: true } },
        },
      }),
    ]);

    return apiOk({ apps, recentRuns });
  } catch (err) {
    return handleApiError(err);
  }
}
