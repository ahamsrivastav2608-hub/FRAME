import { NextResponse } from "next/server";
import { processSheetsJobs, queueSheetsSync } from "@/lib/sheets-jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const all = new URL(request.url).searchParams.get("all") === "1";
    const queued = all ? await queueSheetsSync() : 0;
    const processed = await processSheetsJobs(100);
    return NextResponse.json({ queued, processed });
  } catch (error) {
    console.error("Sheets sync failed", error);
    return NextResponse.json({ error: "Sheets sync failed" }, { status: 500 });
  }
}