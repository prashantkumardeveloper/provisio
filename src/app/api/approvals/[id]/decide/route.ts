import { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, requireSession } from "@/lib/api/response";
import { decideApproval } from "@/lib/workflow/engine";

const decideSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  comment: z.string().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const body = await req.json();
    const data = decideSchema.parse(body);

    const result = await decideApproval({
      approvalId: id,
      decision: data.decision,
      comment: data.comment,
      session,
    });

    return apiOk(result);
  } catch (err) {
    return handleApiError(err);
  }
}
