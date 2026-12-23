import { db } from "@/lib/db";
import { processSheetsJobs, queueSheetsSync } from "@/lib/sheets-jobs";

async function main() {
  if (process.argv.includes("--all")) console.log("Queued submissions", await queueSheetsSync());
  console.log("Sheets jobs", await processSheetsJobs(100));
}
main().catch((error) => { console.error(error); console.error("Sheets worker failed."); process.exitCode = 1; })
  .finally(() => db.$disconnect());
