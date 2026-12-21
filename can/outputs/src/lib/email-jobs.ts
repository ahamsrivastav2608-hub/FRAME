import { db } from "@/lib/db";

const defaults: Record<string, { subject: string; body: string }> = {
  registration: {
    subject: "Welcome to {{eventName}}",
    body: "Hi {{name}},\n\nYour account is ready for {{eventName}}.",
  },
  submission_confirmation: {
    subject: "Your {{eventName}} submission was received",
    body: "Hi {{name}},\n\nWe received your video submission for {{eventName}}.",
  },
  status_update: {
    subject: "Your {{eventName}} submission status",
    body: "Hi {{name}},\n\nYour submission status is now {{status}}.",
  },
  announcement: {
    subject: "{{eventName}} announcement",
    body: "Hi {{name}},\n\n{{message}}",
  },
};

function render(text: string, values: Record<string, string>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? "");
}

async function deliverEmail(payload: unknown) {
  if (!payload || typeof payload !== "object") throw new Error("Invalid email job.");
  const job = payload as { userId?: string; template?: string; message?: string };
  if (!job.userId || !job.template || !defaults[job.template]) throw new Error("Invalid email job.");
  const user = await db.user.findUnique({ where: { id: job.userId }, include: { submission: true } });
  if (!user) return;
  const [settings, custom] = await Promise.all([
    db.eventSettings.findUnique({ where: { id: "main" } }),
    db.emailTemplate.findUnique({ where: { key: job.template } }),
  ]);
  const template = custom ?? defaults[job.template];
  const values = {
    name: user.fullName,
    eventName: settings?.eventName ?? "Student Film Challenge",
    status: user.submission?.status.replaceAll("_", " ") ?? "",
    message: job.message ?? "",
  };
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error("Email service is not configured.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [user.email], subject: render(template.subject, values), text: render(template.body, values) }),
  });
  if (!response.ok) throw new Error(`Email delivery returned HTTP ${response.status}.`);
}

export async function processEmailJobs(limit = 25) {
  const summary = { completed: 0, deferred: 0, failed: 0 };
  for (let i = 0; i < limit; i++) {
    const job = await db.backgroundJob.findFirst({
      where: { type: "EMAIL", status: "PENDING", runAfter: { lte: new Date() } },
      orderBy: { createdAt: "asc" },
    });
    if (!job) break;
    const claimed = await db.backgroundJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: { status: "PROCESSING", attempts: { increment: 1 } },
    });
    if (!claimed.count) continue;
    try {
      await deliverEmail(job.payload);
      await db.backgroundJob.update({ where: { id: job.id }, data: { status: "COMPLETE", lastError: null } });
      summary.completed++;
    } catch (error) {
      const attempts = job.attempts + 1;
      const failed = attempts >= 5;
      await db.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: failed ? "FAILED" : "PENDING",
          lastError: error instanceof Error ? error.message : "Email delivery failed.",
          runAfter: new Date(Date.now() + Math.min(3600000, 15000 * 2 ** (attempts - 1))),
        },
      });
      summary[failed ? "failed" : "deferred"]++;
    }
  }
  return summary;
}
