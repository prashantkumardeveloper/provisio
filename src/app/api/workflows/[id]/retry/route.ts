import { NextRequest } from "next/server";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { retryWorkflow } from "@/lib/workflow/engine";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("workflows:retry");
    const { id } = await context.params;
    const workflow = await retryWorkflow(id, {
      userId: session.userId,
      email: session.email,
    });
    return apiOk({ workflow });
  } catch (err) {
    return handleApiError(err);
  }
}
