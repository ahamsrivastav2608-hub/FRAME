import { db } from "@/lib/db";
import { isGoogleDriveConfigured } from "@/lib/google-drive";

export async function getEventSettings() {
  return db.eventSettings.findUnique({ where: { id: "main" } });
}

export async function assertSubmissionsOpen() {
  const settings = await getEventSettings();
  if (settings?.submissionsOpen === false) {
    return { ok: false as const, status: 403, error: "Submissions are currently closed." };
  }
  if (settings?.deadline && settings.deadline < new Date()) {
    return { ok: false as const, status: 403, error: "The submission deadline has passed." };
  }
  return { ok: true as const, settings };
}

export async function getStudentDashboardState(userId: string) {
  const [submission, driveJob, eventSettings] = await Promise.all([
    db.submission.findUnique({ where: { userId } }),
    db.backgroundJob.findFirst({
      where: {
        type: "DRIVE_UPLOAD",
        payload: { path: ["userId"], equals: userId },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        attempts: true,
        lastError: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    getEventSettings(),
  ]);

  return {
    submission,
    driveJob,
    eventSettings,
    driveConfigured: isGoogleDriveConfigured(),
  };
}
