import type { Prisma, SubmissionStatus } from "@prisma/client";
import { db } from "@/lib/db";

export type SubmissionQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: SubmissionStatus;
  sort?: "newest" | "oldest" | "name";
};

export async function listContestSubmissions(query: SubmissionQuery = {}) {
  const page = Math.max(1, Math.floor(query.page || 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(query.pageSize || 25)));
  const search = query.search?.trim();
  const where: Prisma.SubmissionWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(search ? { user: { OR: [
      { fullName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { phone: { contains: search } },
    ] } } : {}),
  };
  const orderBy: Prisma.SubmissionOrderByWithRelationInput =
    query.sort === "name" ? { user: { fullName: "asc" } } :
    { submittedAt: query.sort === "oldest" ? "asc" : "desc" };
  const [total, entries] = await Promise.all([
    db.submission.count({ where }),
    db.submission.findMany({
      where, orderBy, skip: (page - 1) * pageSize, take: pageSize,
      include: { user: { select: { fullName: true, email: true, phone: true } } },
    }),
  ]);
  return { entries, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getContestOverview() {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today.getTime() - 29 * 86400000);
  const [registrations, submissions, todaySubmissions, statuses, recent] = await Promise.all([
    db.user.count(), db.submission.count(),
    db.submission.count({ where: { submittedAt: { gte: today } } }),
    db.submission.groupBy({ by: ["status"], _count: { _all: true } }),
    db.submission.findMany({ where: { submittedAt: { gte: start } }, select: { submittedAt: true } }),
  ]);
  const days = Array.from({ length: 30 }, (_, i) => ({
    date: new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10), count: 0,
  }));
  const buckets = new Map(days.map((day) => [day.date, day]));
  for (const row of recent) {
    const bucket = buckets.get(row.submittedAt.toISOString().slice(0, 10));
    if (bucket) bucket.count++;
  }
  return { registrations, submissions, todaySubmissions, statuses, days };
}

export async function recordReview(
  ids: string[],
  review: { status: SubmissionStatus; score?: number | null; reviewerNote?: string | null },
  actor: { id: string; email: string },
) {
  const uniqueIds = [...new Set(ids)].slice(0, 1000);
  return db.$transaction(async (tx) => {
    const entries = await tx.submission.findMany({
      where: { id: { in: uniqueIds } }, select: { id: true, userId: true },
    });
    await tx.submission.updateMany({ where: { id: { in: entries.map((e) => e.id) } }, data: review });
    if (entries.length) {
      await tx.activityLog.createMany({ data: entries.map((e) => ({
        actorId: actor.id, actorEmail: actor.email, action: "REVIEW_UPDATED",
        entityType: "Submission", entityId: e.id, details: { status: review.status },
      })) });
      await tx.backgroundJob.createMany({ data: entries.flatMap((e) => [
        { type: "EMAIL" as const, payload: { userId: e.userId, template: "status_update" } },
        { type: "SHEETS_SYNC" as const, payload: { submissionId: e.id } },
      ]) });
    }
    return entries.length;
  });
}

export async function saveContestSettings(
  settings: Prisma.EventSettingsUpdateInput,
  actor: { id: string; email: string },
) {
  return db.$transaction(async (tx) => {
    const event = await tx.eventSettings.upsert({
      where: { id: "main" }, update: {}, create: { id: "main" },
    });
    const saved = await tx.eventSettings.update({ where: { id: event.id }, data: settings });
    await tx.activityLog.create({ data: {
      actorId: actor.id, actorEmail: actor.email, action: "SETTINGS_UPDATED",
      entityType: "EventSettings", entityId: saved.id,
    } });
    return saved;
  });
}

export function submissionsCsv(rows: Awaited<ReturnType<typeof listContestSubmissions>>["entries"]) {
  const cell = (value: unknown) => {
    const text = String(value ?? "");
    const safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return [
    ["Name", "Email", "Phone", "Video", "Submitted", "Status", "Score", "Notes"],
    ...rows.map((r) => [r.user.fullName, r.user.email, r.user.phone, r.videoUrl,
      r.submittedAt.toISOString(), r.status, r.score, r.reviewerNote]),
  ].map((row) => row.map(cell).join(",")).join("\r\n");
}

export function submissionsExcel(rows: Awaited<ReturnType<typeof listContestSubmissions>>["entries"]) {
  const escape = (value: unknown) => String(value ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&apos;");
  const values = [
    ["Name", "Email", "Phone", "Video", "Submitted", "Status", "Score", "Notes"],
    ...rows.map((r) => [r.user.fullName, r.user.email, r.user.phone, r.videoUrl,
      r.submittedAt.toISOString(), r.status, r.score, r.reviewerNote]),
  ];
  const table = values.map((row) => "<Row>" + row.map((value) =>
    `<Cell><Data ss:Type="String">${escape(value)}</Data></Cell>`).join("") + "</Row>").join("");
  return '<?xml version="1.0"?>' +
    '<?mso-application progid="Excel.Sheet"?>' +
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' +
    '<Worksheet ss:Name="Submissions"><Table>' + table + '</Table></Worksheet></Workbook>';
}

export async function queueAnnouncement(message: string, userIds?: string[]) {
  const text = message.trim().slice(0, 10000);
  if (!text) throw new Error("Enter an announcement.");
  let cursor: string | undefined;
  let count = 0;
  while (true) {
    const users: { id: string }[] = await db.user.findMany({
      where: userIds ? { id: { in: userIds } } : {},
      select: { id: true }, orderBy: { id: "asc" }, take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!users.length) break;
    await db.backgroundJob.createMany({ data: users.map((user) => ({
      type: "EMAIL", payload: { userId: user.id, template: "announcement", message: text },
    })) });
    count += users.length;
    cursor = users[users.length - 1].id;
  }
  return count;
}
