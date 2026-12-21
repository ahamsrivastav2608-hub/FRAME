import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { processPendingDriveUploads } from "@/lib/submission-worker";

function loadDotEnvIfPresent() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) return;
  const lines = readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadDotEnvIfPresent();
  const ignoreRunAfter = process.argv.includes("--now");
  const summary = await processPendingDriveUploads({ limit: 25, ignoreRunAfter });
  console.log("Drive upload worker summary:", JSON.stringify(summary));
}

main()
  .catch((err) => {
    console.error("Drive upload worker error:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
