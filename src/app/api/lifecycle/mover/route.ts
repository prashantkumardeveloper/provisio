import { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, requirePermission } from "@/lib/api/response";
import { initiateMoverWorkflow } from "@/lib/workflow/engine";

const moverSchema = z.object({
  employeeId: z.string().min(1),
  targetDepartmentId: z.string().min(1),
  targetPositionId: z.string().min(1),
  targetRoleId: z.string().optional().nullable(),
  idempotencyKey: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("lifecycle:mover");
    const body = await req.json();
    const data = moverSchema.parse(body);

    const res = await initiateMoverWorkflow({
      employeeId: data.employeeId,
      targetDepartmentId: data.targetDepartmentId,
      targetPositionId: data.targetPositionId,
      targetRoleId: data.targetRoleId,
      idempotencyKey: data.idempotencyKey,
      actor: { userId: session.userId, email: session.email },
    });

    return apiOk(res, res.deduplicated ? 200 : 201);
  } catch (err) {
    return handleApiError(err);
  }
}
