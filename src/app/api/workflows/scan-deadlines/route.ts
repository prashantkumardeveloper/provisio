import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { scanAndEscalateDeadlines } from "@/lib/workflow/engine";

export async function POST() {
  try {
    const session = await requirePermission("workflows:retry");
    const escalatedCount = await scanAndEscalateDeadlines({
      userId: session.userId,
      email: session.email,
    });
    return apiOk({ escalatedCount });
  } catch (err) {
    return handleApiError(err);
  }
}
