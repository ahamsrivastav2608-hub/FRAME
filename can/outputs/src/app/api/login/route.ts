import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";
export async function POST(req: Request) {
  const data = z.object({ email: z.string().email(), password: z.string().min(1).max(100) }).safeParse(await req.json().catch(() => null));
  if (!data.success) return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  const user = await db.user.findUnique({ where: { email: data.data.email.toLowerCase() } });
  if (!user || !(await bcrypt.compare(data.data.password, user.passwordHash))) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  await createSession(user.id);
  return NextResponse.json({ ok: true });
}
