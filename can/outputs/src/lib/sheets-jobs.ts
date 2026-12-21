import { db } from "@/lib/db";
import { getDriveAccessToken, getDriveConfig } from "@/lib/google-drive";

async function syncSubmissions(ids: string[]) {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const tab = process.env.GOOGLE_SHEET_TAB || "Submissions";
  const { clientEmail, privateKey } = getDriveConfig();
  if (!sheetId || !clientEmail || !privateKey) throw new Error("Google Sheets is not configured.");
  const submissions = await db.submission.findMany({
    where: { id: { in: [...new Set(ids)] } }, include: { user: true },
  });
  if (!submissions.length) return;
  const token = await getDriveAccessToken(clientEmail, privateKey);
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}`;
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const metadata = await fetch(`${base}?fields=sheets.properties`, { headers });
  if (!metadata.ok) throw new Error(`Sheets metadata returned HTTP ${metadata.status}.`);
  const info = await metadata.json() as { sheets?: { properties?: { title: string; sheetId: number; gridProperties?: { rowCount: number } } }[] };
  const properties = info.sheets?.find((s) => s.properties?.title === tab)?.properties;
  if (!properties) throw new Error(`The ${tab} sheet tab does not exist.`);
  const lastRow = Math.max(...submissions.map((s) => s.sheetRow));
  if ((properties.gridProperties?.rowCount ?? 0) < lastRow) {
    const resize = await fetch(`${base}:batchUpdate`, {
      method: "POST", headers,
      body: JSON.stringify({ requests: [{ updateSheetProperties: {
        properties: { sheetId: properties.sheetId, gridProperties: { rowCount: Math.ceil(lastRow / 1000) * 1000 } },
        fields: "gridProperties.rowCount",
      } }] }),
    });
    if (!resize.ok) throw new Error(`Sheets resize returned HTTP ${resize.status}.`);
  }
  const quotedTab = "'" + tab.replaceAll("'", "''") + "'";
  const data = [
    { range: `${quotedTab}!A1:G1`, values: [["Submission ID", "Name", "Email", "Phone", "Video", "Submitted", "Status"]] },
    ...submissions.map((s) => ({
      range: `${quotedTab}!A${s.sheetRow}:G${s.sheetRow}`,
      values: [[s.id, s.user.fullName, s.user.email, s.user.phone ?? "", s.videoUrl, s.submittedAt.toISOString(), s.status]],
    })),
  ];
  const response = await fetch(`${base}/values:batchUpdate`, {
    method: "POST", headers, body: JSON.stringify({ valueInputOption: "RAW", data }),
  });
  if (!response.ok) throw new Error(`Sheets update returned HTTP ${response.status}.`);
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
