import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";
const schema = z.object({ fullName: z.string().trim().min(2).max(100), email: z.string().trim().email().max(254), password: z.string().min(10).max(100), consent: z.literal(true) });
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the form fields and try again." }, { status: 400 });
  const { fullName, email, password } = parsed.data;
  try {
    const user = await db.user.create({ data: { fullName, email: email.toLowerCase(), passwordHash: await bcrypt.hash(password, 12), consentAt: new Date() }, select: { id: true } });
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "An account with that email may already exist." }, { status: 409 }); }
}
