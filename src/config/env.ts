export function getEnv() {
  return {
    databaseUrl: process.env.DATABASE_URL ?? "",
    authSecret:
      process.env.AUTH_SECRET ||
      "provisio-dev-fallback-secret-change-in-production-32bytes",
    sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || "24"),
    mlServiceUrl: process.env.ML_SERVICE_URL || "http://127.0.0.1:8001",
    mlServiceTimeoutMs: Number(process.env.ML_SERVICE_TIMEOUT_MS || "4000"),
    hrisWebhookSecret:
      process.env.HRIS_WEBHOOK_SECRET || "provisio-hris-webhook-demo-secret",
    emailProvider: process.env.EMAIL_PROVIDER || "console",
    emailFrom: process.env.EMAIL_FROM || "noreply@provisio.example.com",
    isProduction: process.env.NODE_ENV === "production",
  };
}
