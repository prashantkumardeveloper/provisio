import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getEnv } from "@/config/env";
import { apiError, apiOk, handleApiError } from "@/lib/api/response";
import {
  initiateJoinerWorkflow,
  initiateLeaverWorkflow,
  initiateMoverWorkflow,
} from "@/lib/workflow/engine";
import { recordAuditEvent } from "@/lib/audit";

const hrisWebhookSchema = z.object({
  eventId: z.string().min(4),
  eventType: z.enum(["HIRE", "TRANSFER", "TERMINATE"]),
  employeeEmail: z.string().email(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  departmentCode: z.string().optional(),
  positionCode: z.string().optional(),
  reason: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const secret = req.headers.get("x-hris-secret");
    if (secret !== getEnv().hrisWebhookSecret) {
      return apiError("Invalid HRIS webhook signature", 401);
    }

    const body = await req.json();
    const payload = hrisWebhookSchema.parse(body);

    const systemActor = {
      userId:
        (await prisma.user.findFirst({ where: { role: "HR" } }))?.id ??
        "system-hris",
      email: "hris-webhook@provisio.io",
    };

    if (payload.eventType === "HIRE") {
      const dept = await prisma.department.findUnique({
        where: { code: payload.departmentCode || "ENG" },
      });
      const pos = await prisma.position.findUnique({
        where: { code: payload.positionCode || "POS_SWE" },
      });
      if (!dept || !pos) {
        return apiError("Unknown departmentCode or positionCode", 400);
      }

      let emp = await prisma.employee.findUnique({
        where: { email: payload.employeeEmail.toLowerCase() },
      });
      if (!emp) {
        const count = await prisma.employee.count();
        emp = await prisma.employee.create({
          data: {
            employeeCode: `EMP-${1100 + count}`,
            firstName: payload.firstName || "New",
            lastName: payload.lastName || "Hire",
            email: payload.employeeEmail.toLowerCase(),
            departmentId: dept.id,
            positionId: pos.id,
            status: "PRE_HIRE",
            hireDate: new Date(),
          },
        });
      }

      const res = await initiateJoinerWorkflow({
        employeeId: emp.id,
        actor: systemActor,
        idempotencyKey: `hris-${payload.eventId}`,
      });

      await recordAuditEvent({
        actorEmail: systemActor.email,
        action: "HRIS_WEBHOOK_PROCESSED",
        entityType: "WorkflowInstance",
        entityId: res.workflow.id,
        employeeId: emp.id,
        details: { eventId: payload.eventId, eventType: "HIRE", deduplicated: res.deduplicated },
      });

      return apiOk(res);
    }

    const emp = await prisma.employee.findUnique({
      where: { email: payload.employeeEmail.toLowerCase() },
    });
    if (!emp) return apiError("Employee not found for HRIS event", 404);

    if (payload.eventType === "TRANSFER") {
      const dept = await prisma.department.findUnique({
        where: { code: payload.departmentCode || "ENG" },
      });
      const pos = await prisma.position.findUnique({
        where: { code: payload.positionCode || "POS_SWE" },
      });
      if (!dept || !pos) {
        return apiError("Unknown target departmentCode or positionCode", 400);
      }
      const res = await initiateMoverWorkflow({
        employeeId: emp.id,
        targetDepartmentId: dept.id,
        targetPositionId: pos.id,
        actor: systemActor,
        idempotencyKey: `hris-${payload.eventId}`,
      });
      return apiOk(res);
    }

    const res = await initiateLeaverWorkflow({
      employeeId: emp.id,
      reason: payload.reason || "HRIS termination webhook",
      actor: systemActor,
      idempotencyKey: `hris-${payload.eventId}`,
    });
    return apiOk(res);
  } catch (err) {
    return handleApiError(err);
  }
}
