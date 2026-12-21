import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { resolveCurrentUser } from "@/lib/current-user";
import { assertSubmissionsOpen, getStudentDashboardState } from "@/lib/submission-helpers";

const driveLinkSchema = z.object({
  videoUrl: z.string().trim().url().max(2000),
  videoName: z.string().trim().min(1).max(200).optional(),
});

export async function GET() {
  const user = await resolveCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  const state = await getStudentDashboardState(user.id);
  return NextResponse.json({ user, ...state });
}

export async function POST(req: Request) {
  const user = await resolveCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  const parsed = driveLinkSchema.safeParse(await req.json().catch(() => null));
  if (
    !parsed.success ||
    !/^https:\/\/drive\.google\.com\/(file\/d\/|open\?id=|drive\/folders\/)/i.test(
      parsed.data.videoUrl
    )
  ) {
    return NextResponse.json(
      { error: "Paste a valid Google Drive share link (https://drive.google.com/...)." },
      { status: 400 }
    );
  }

  const openCheck = await assertSubmissionsOpen();
  if (!openCheck.ok) {
    return NextResponse.json({ error: openCheck.error }, { status: openCheck.status });
  }

  try {
    const submission = await db.submission.upsert({
      where: { userId: user.id },
      update: {
        videoUrl: parsed.data.videoUrl,
        videoName: parsed.data.videoName ?? null,
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
      create: {
        userId: user.id,
        videoUrl: parsed.data.videoUrl,
        videoName: parsed.data.videoName ?? null,
      },
    });

    await db.backgroundJob.updateMany({
      where: {
        type: "DRIVE_UPLOAD",
        status: "PENDING",
        payload: { path: ["userId"], equals: user.id },
      },
      data: {
        status: "FAILED",
        lastError: "Superseded by direct Google Drive link submission.",
      },
    });

    await db.backgroundJob.createMany({
      data: [
        { type: "SHEETS_SYNC", payload: { submissionId: submission.id } },
        { type: "EMAIL", payload: { userId: user.id, template: "submission_confirmation" } },
      ],
    });

    return NextResponse.json({
      ok: true,
      status: submission.status,
      submission,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not save your submission. Please try again." },
      { status: 500 }
    );
  }
}
