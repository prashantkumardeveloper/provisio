import {
  clearSessionCookie,
  getSessionFromCookies,
} from "@/lib/auth/session";
import { apiOk, handleApiError } from "@/lib/api/response";
import { recordAuditEvent } from "@/lib/audit";

export async function POST() {
  try {
    const session = await getSessionFromCookies();
    await clearSessionCookie();
    if (session) {
      await recordAuditEvent({
        actorUserId: session.userId,
        actorEmail: session.email,
        action: "AUTH_LOGOUT",
        entityType: "User",
        entityId: session.userId,
      });
    }
    return apiOk({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
