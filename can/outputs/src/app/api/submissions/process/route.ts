import { NextResponse } from "next/server";
import { resolveCurrentUser } from "@/lib/current-user";
import { getStudentDashboardState } from "@/lib/submission-helpers";
import { processPendingDriveUploads } from "@/lib/submission-worker";

export const runtime = "nodejs";

export async function POST() {
  const user = await resolveCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  const summary = await processPendingDriveUploads({ limit: 5, ignoreRunAfter: true });
  const state = await getStudentDashboardState(user.id);

  return NextResponse.json({
    ok: true,
    summary,
    ...state,
  });
}
