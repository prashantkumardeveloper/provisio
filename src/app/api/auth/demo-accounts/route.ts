import { prisma } from "@/lib/db";
import { apiOk, handleApiError } from "@/lib/api/response";

export async function GET() {
  try {
    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: {
        email: true,
        name: true,
        role: true,
      },
      orderBy: { role: "asc" },
    });
    return apiOk({ accounts: users });
  } catch (err) {
    return handleApiError(err);
  }
}
