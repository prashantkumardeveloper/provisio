import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiOk, handleApiError, requireSession } from "@/lib/api/response";

export async function GET() {
  try {
    const session = await requireSession();
    const notifications = await prisma.notification.findMany({
      where: {
        OR: [{ userId: session.userId }, { recipientEmail: session.email }],
        channel: "IN_APP",
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return apiOk({ notifications, unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireSession();
    const body = await req.json().catch(() => ({}));
    const notificationId =
      typeof body.id === "string" ? body.id : undefined;

    await prisma.notification.updateMany({
      where: {
        ...(notificationId ? { id: notificationId } : {}),
        OR: [{ userId: session.userId }, { recipientEmail: session.email }],
      },
      data: { isRead: true },
    });

    return apiOk({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
