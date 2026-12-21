import { stat, unlink } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { isGoogleDriveConfigured, uploadFileToDrive } from "@/lib/google-drive";

export interface DriveUploadJobPayload {
  submissionId: string;
  userId: string;
  filePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface WorkerSummary {
  processed: number;
  completed: number;
  deferred: number;
  failed: number;
}

const MAX_ATTEMPTS = 5;
let activeDrain: Promise<WorkerSummary> | null = null;

function isValidPayload(value: unknown): value is DriveUploadJobPayload {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.submissionId === "string" &&
    typeof p.userId === "string" &&
    typeof p.filePath === "string" &&
    typeof p.fileName === "string" &&
    typeof p.mimeType === "string" &&
    typeof p.sizeBytes === "number"
  );
}

function resolveSafeStagedPath(filePath: string): string {
  const uploadsRoot = path.resolve(process.cwd(), ".uploads");
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(uploadsRoot + path.sep)) {
    throw new Error("Refusing to read staged file outside .uploads directory.");
  }
  return resolved;
}

async function claimNextDriveUploadJob(ignoreRunAfter: boolean) {
  const now = new Date();
  const candidate = await db.backgroundJob.findFirst({
    where: {
      type: "DRIVE_UPLOAD",
      status: "PENDING",
      ...(ignoreRunAfter ? {} : { runAfter: { lte: now } }),
    },
    orderBy: { createdAt: "asc" },
  });

  if (!candidate) return null;

  const claimed = await db.backgroundJob.updateMany({
    where: { id: candidate.id, status: "PENDING" },
    data: { status: "PROCESSING", attempts: { increment: 1 } },
  });

  if (claimed.count === 0) return null;

  return db.backgroundJob.findUnique({ where: { id: candidate.id } });
}

async function runSingleJob(job: NonNullable<Awaited<ReturnType<typeof claimNextDriveUploadJob>>>) {
  if (!isValidPayload(job.payload)) {
    await db.backgroundJob.update({
      where: { id: job.id },
      data: { status: "FAILED", lastError: "Invalid DRIVE_UPLOAD job payload." },
    });
    return "failed" as const;
  }

  const payload = job.payload;
  let safePath: string;
  try {
    safePath = resolveSafeStagedPath(payload.filePath);
    await stat(safePath);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Staged video file missing.";
    await db.backgroundJob.update({
      where: { id: job.id },
      data: { status: "FAILED", lastError: message },
    });
    return "failed" as const;
  }

  if (!isGoogleDriveConfigured()) {
    await db.backgroundJob.update({
      where: { id: job.id },
      data: {
        status: "PENDING",
        attempts: Math.max(0, job.attempts - 1),
        runAfter: new Date(Date.now() + 60_000),
        lastError:
          "Google Drive credentials are not configured (set GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, and GOOGLE_DRIVE_FOLDER_ID).",
      },
    });
    return "deferred" as const;
  }

  try {
    const uploaded = await uploadFileToDrive({
      filePath: safePath,
      fileName: payload.fileName,
      mimeType: payload.mimeType,
      sizeBytes: payload.sizeBytes,
    });

    await db.$transaction([
      db.submission.update({
        where: { id: payload.submissionId },
        data: {
          videoUrl: uploaded.webViewLink,
          videoName: uploaded.name,
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      }),
      db.backgroundJob.update({
        where: { id: job.id },
        data: { status: "COMPLETE", lastError: null },
      }),
      db.backgroundJob.create({
        data: { type: "SHEETS_SYNC", payload: { submissionId: payload.submissionId } },
      }),
      db.backgroundJob.create({
        data: {
          type: "EMAIL",
          payload: { userId: payload.userId, template: "submission_confirmation" },
        },
      }),
    ]);

    await unlink(safePath).catch(() => {});
    return "completed" as const;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Google Drive upload failed.";
    const exhausted = job.attempts >= MAX_ATTEMPTS;
    const backoffMs = Math.min(60 * 60_000, 15_000 * 2 ** Math.max(0, job.attempts - 1));

    await db.backgroundJob.update({
      where: { id: job.id },
      data: {
        status: exhausted ? "FAILED" : "PENDING",
        lastError: message,
        runAfter: new Date(Date.now() + backoffMs),
      },
    });

    return exhausted ? ("failed" as const) : ("deferred" as const);
  }
}

export async function processPendingDriveUploads(options?: {
  limit?: number;
  ignoreRunAfter?: boolean;
}): Promise<WorkerSummary> {
  if (activeDrain) {
    return activeDrain;
  }

  const limit = options?.limit ?? 10;
  const ignoreRunAfter = options?.ignoreRunAfter ?? false;

  activeDrain = (async () => {
    const summary: WorkerSummary = { processed: 0, completed: 0, deferred: 0, failed: 0 };
    for (let i = 0; i < limit; i++) {
      const job = await claimNextDriveUploadJob(ignoreRunAfter);
      if (!job) break;

      summary.processed += 1;
      const outcome = await runSingleJob(job);
      summary[outcome] += 1;

      if (outcome === "deferred" && !isGoogleDriveConfigured()) {
        break;
      }
    }
    return summary;
  })();

  try {
    return await activeDrain;
  } finally {
    activeDrain = null;
  }
}

/**
 * Triggers non-blocking background processing of queued DRIVE_UPLOAD jobs.
 */
export function scheduleDriveUploadDrain(): void {
  void processPendingDriveUploads({ limit: 5, ignoreRunAfter: true }).catch((err) => {
    console.error("[drive-upload-worker] Background drain failed:", err);
  });
}
