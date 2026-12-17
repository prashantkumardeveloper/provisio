import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import path from "node:path";
import fs from "node:fs";

async function main() {
  const dataDir = path.resolve(process.cwd(), ".pglite", "provisio");
  fs.mkdirSync(dataDir, { recursive: true });

  const port = Number(process.env.LOCAL_PG_PORT || "5432");
  const host = process.env.LOCAL_PG_HOST || "127.0.0.1";

  console.log(`[Provisio Local PG] Initializing PostgreSQL data dir: ${dataDir}`);
  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    port,
    host,
  });

  // Prevent transient client disconnect ECONNRESET from crashing the local PG server
  process.on("uncaughtException", (err: NodeJS.ErrnoException) => {
    if (err.code === "ECONNRESET" || err.code === "EPIPE") {
      return;
    }
    console.error("[Provisio Local PG] Uncaught error:", err);
  });

  await server.start();
  console.log(
    `[Provisio Local PG] PostgreSQL wire server listening on postgresql://postgres:postgres@${host}:${port}/provisio`
  );

  const shutdown = async () => {
    console.log("\n[Provisio Local PG] Shutting down...");
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[Provisio Local PG] Failed to start:", err);
  process.exit(1);
});
