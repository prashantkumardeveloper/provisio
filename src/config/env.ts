const DEV_FALLBACK_AUTH_SECRET =
  "provisio-dev-fallback-secret-change-in-production-32bytes";
const DEV_FALLBACK_HRIS_SECRET = "provisio-hris-webhook-demo-secret";

export function getEnv() {
  const isProd = process.env.NODE_ENV === "production";
  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

  const rawAuthSecret = process.env.AUTH_SECRET;
  if (isProd && !isBuildPhase && !rawAuthSecret) {
    throw new Error(
      "SECURITY ERROR: AUTH_SECRET environment variable must be set in production."
    );
  }

  const rawHrisSecret = process.env.HRIS_WEBHOOK_SECRET;
  if (isProd && !isBuildPhase && !rawHrisSecret) {
    throw new Error(
      "SECURITY ERROR: HRIS_WEBHOOK_SECRET environment variable must be set in production."
    );
  }

  // On Vercel without an explicitly configured external ML service URL, avoid calling 127.0.0.1
  const configuredMlUrl = process.env.ML_SERVICE_URL?.trim();
  const mlServiceUrl =
    configuredMlUrl ||
    (process.env.VERCEL ? "" : "http://127.0.0.1:8001");

  return {
    databaseUrl: process.env.DATABASE_URL ?? "",
    authSecret: rawAuthSecret || DEV_FALLBACK_AUTH_SECRET,
    sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || "24"),
    mlServiceUrl,
    mlServiceTimeoutMs: Number(process.env.ML_SERVICE_TIMEOUT_MS || "4000"),
    hrisWebhookSecret: rawHrisSecret || DEV_FALLBACK_HRIS_SECRET,
    emailProvider: process.env.EMAIL_PROVIDER || "console",
    emailFrom: process.env.EMAIL_FROM || "noreply@provisio.example.com",
    isProduction: isProd,
  };
}
