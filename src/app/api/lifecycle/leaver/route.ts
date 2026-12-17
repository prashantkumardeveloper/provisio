import { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { initiateLeaverWorkflow } from "@/lib/workflow/engine";

const leaverSchema = z.object({
  employeeId: z.string().min(1),
  reason: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("lifecycle:leaver");
    const body = await req.json();
    const data = leaverSchema.parse(body);

    const res = await initiateLeaverWorkflow({
      employeeId: data.employeeId,
      reason: data.reason,
      idempotencyKey: data.idempotencyKey,
      actor: { userId: session.userId, email: session.email },
    });

    return apiOk(res, res.deduplicated ? 200 : 201);
  } catch (err) {
    return handleApiError(err);
  }
}
