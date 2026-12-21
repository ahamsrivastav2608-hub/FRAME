import { db } from "@/lib/db";
import { processEmailJobs } from "@/lib/email-jobs";

processEmailJobs()
  .then((summary) => console.log("Email jobs", summary))
  .catch(() => { console.error("Email worker failed."); process.exitCode = 1; })
  .finally(() => db.$disconnect());
