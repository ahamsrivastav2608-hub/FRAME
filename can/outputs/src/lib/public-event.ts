import { db } from "@/lib/db";

export async function getPublicEvent() {
  try {
    return await db.eventSettings.findUnique({ where: { id: "main" } });
  } catch {
    return null;
  }
}

export function formatEventDate(date: Date | null, timeZone: string) {
  if (!date) return "[Deadline]";
  try {
    return new Intl.DateTimeFormat("en", {
      dateStyle: "medium", timeStyle: "short", timeZone,
    }).format(date) + ` (${timeZone})`;
  } catch {
    return date.toISOString();
  }
}
