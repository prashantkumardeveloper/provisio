import { prisma } from "@/lib/db";
import { getEnv } from "@/config/env";
import type { Prisma } from "@prisma/client";

export interface NotifyInput {
  userId?: string | null;
  recipientEmail: string;
  title: string;
  message: string;
  type?: "INFO" | "WARNING" | "CRITICAL" | "APPROVAL";
  metadata?: Record<string, unknown>;
  sendEmail?: boolean;
}

export async function createNotification(input: NotifyInput) {
  const env = getEnv();

  const inApp = await prisma.notification.create({
    data: {
      userId: input.userId ?? null,
      recipientEmail: input.recipientEmail,
      channel: "IN_APP",
      title: input.title,
      message: input.message,
      type: input.type ?? "INFO",
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });

  if (input.sendEmail !== false) {
    // Email abstraction: records outbound email notification and logs via configured provider
    await prisma.notification.create({
      data: {
        userId: input.userId ?? null,
        recipientEmail: input.recipientEmail,
        channel: "EMAIL",
        title: input.title,
        message: input.message,
        type: input.type ?? "INFO",
        metadata: {
          from: env.emailFrom,
          provider: env.emailProvider,
          ...(input.metadata ?? {}),
        } as Prisma.InputJsonValue,
      },
    });
  }

  return inApp;
}
