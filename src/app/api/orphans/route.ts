import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { detectOrphanAccounts } from "@/lib/access/service";

export async function GET() {
  try {
    await requirePermission("access:read");
    const orphans = await detectOrphanAccounts();
    return apiOk({ orphans });
  } catch (err) {
    return handleApiError(err);
  }
}
