import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { auth } from "@/lib/auth/server";

export interface CurrentUser {
  id: string;
  fullName: string;
  email: string;
  authSource: "frame" | "neon_auth";
}

/**
 * Resolves the signed-in student from either the legacy `frame_session` cookie
 * or Neon Managed Better Auth, ensuring a linked `User` record exists in Postgres.
 */
export async function resolveCurrentUser(): Promise<CurrentUser | null> {
  const frameSession = await getSession();
  if (frameSession?.userId) {
    const user = await db.user.findUnique({
      where: { id: frameSession.userId },
      select: { id: true, fullName: true, email: true },
    });
    if (user) {
      return { ...user, authSource: "frame" };
    }
  }

  try {
    const { data: neonSession } = await auth.getSession();
    const neonUser = neonSession?.user;
    if (!neonUser?.email) {
      return null;
    }

    const email = neonUser.email.toLowerCase();
    const fullName = neonUser.name?.trim() || email.split("@")[0] || "Student";
    const user = await db.user.upsert({
      where: { email },
      update: {},
      create: {
        fullName,
        email,
        phone: null,
        passwordHash: "neon_auth_managed",
        consentAt: new Date(),
      },
      select: { id: true, fullName: true, email: true },
    });

    return { ...user, authSource: "neon_auth" };
  } catch {
    return null;
  }
}
