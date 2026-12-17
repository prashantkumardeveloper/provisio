import { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { initiateJoinerWorkflow } from "@/lib/workflow/engine";

const joinerSchema = z.object({
  employeeId: z.string().min(1),
  roleId: z.string().optional().nullable(),
  idempotencyKey: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("lifecycle:joiner");
    const body = await req.json();
    const data = joinerSchema.parse(body);

    const res = await initiateJoinerWorkflow({
      employeeId: data.employeeId,
      roleId: data.roleId,
      idempotencyKey: data.idempotencyKey,
      actor: { userId: session.userId, email: session.email },
    });

    return apiOk(res, res.deduplicated ? 200 : 201);
  } catch (err) {
    return handleApiError(err);
  }
}
