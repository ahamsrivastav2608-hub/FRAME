import { db } from "@/lib/db";

type SheetRow = {
  name: string; email: string; status: string;
  videoLink?: string; phone?: string;
};

// action "signin" only adds missing rows; "sync" also updates existing rows
export async function sendToSheet(action: "signin" | "sync", rows: SheetRow[]) {
  const url = process.env.SHEET_WEBHOOK_URL;
  const secret = process.env.SHEET_SECRET;
  if (!url || !secret) throw new Error("Google Sheets is not configured.");
  const response = await fetch(url, {
    method: "POST",
    body: JSON.stringify({ secret, action, rows }),
    signal: AbortSignal.timeout(action === "signin" ? 5000 : 45000),
  });
  if (!response.ok) throw new Error(`Sheets bridge returned HTTP ${response.status}.`);
  const result = await response.json() as { ok: boolean; error?: string };
  if (!result.ok) throw new Error(result.error || "Sheets bridge failed.");
}

// Never blocks login if the Sheet is down
export async function recordSignIn(name: string, email: string) {
  try {
    await sendToSheet("signin", [{ name, email: email.toLowerCase(), status: "SIGNED_IN" }]);
  } catch (error) {
    console.error("Sheet sign-in row failed", error);
  }
}

async function syncSubmissions(ids: string[]) {
  const submissions = await db.submission.findMany({
    where: { id: { in: [...new Set(ids)] } }, include: { user: true },
  });
  if (!submissions.length) return;
  await sendToSheet("sync", submissions.map((s) => ({
    name: s.user.fullName, email: s.user.email.toLowerCase(), status: s.status,
    videoLink: s.videoUrl, phone: s.user.phone ?? "",
  })));
  await db.submission.updateMany({
    where: { id: { in: submissions.map((s) => s.id) } }, data: { sheetsSyncedAt: new Date() },
  });
}

export async function processSheetsJobs(limit = 100) {
  const summary = { completed: 0, deferred: 0, failed: 0 };
  const candidates = await db.backgroundJob.findMany({
    where: { type: "SHEETS_SYNC", status: "PENDING", runAfter: { lte: new Date() } },
    orderBy: { createdAt: "asc" }, take: Math.min(limit, 100),
  });
  const jobs: typeof candidates = [];
  for (const job of candidates) {
    const claim = await db.backgroundJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: { status: "PROCESSING", attempts: { increment: 1 } },
    });
    if (claim.count) jobs.push(job);
  }
  if (!jobs.length) return summary;
  try {
    const ids = jobs.map((job) => {
      const payload = job.payload as { submissionId?: string };
      if (!payload.submissionId) throw new Error("Missing submission ID.");
      return payload.submissionId;
    });
    await syncSubmissions(ids);
    await db.backgroundJob.updateMany({
      where: { id: { in: jobs.map((j) => j.id) } }, data: { status: "COMPLETE", lastError: null },
    });
    summary.completed = jobs.length;
  } catch (error) {
    for (const job of jobs) {
      const attempts = job.attempts + 1;
      const failed = attempts >= 5;
      await db.backgroundJob.update({ where: { id: job.id }, data: {
        status: failed ? "FAILED" : "PENDING",
        lastError: error instanceof Error ? error.message : "Sheets sync failed.",
        runAfter: new Date(Date.now() + Math.min(3600000, 15000 * 2 ** (attempts - 1))),
      } });
      summary[failed ? "failed" : "deferred"]++;
    }
  }
  return summary;
}

export async function queueSheetsSync() {
  let cursor: string | undefined;
  let count = 0;
  while (true) {
    const rows: { id: string }[] = await db.submission.findMany({
      select: { id: true }, orderBy: { id: "asc" }, take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!rows.length) break;
    await db.backgroundJob.createMany({ data: rows.map((row) => ({
      type: "SHEETS_SYNC", payload: { submissionId: row.id },
    })) });
    count += rows.length;
    cursor = rows[rows.length - 1].id;
  }
  return count;
}
