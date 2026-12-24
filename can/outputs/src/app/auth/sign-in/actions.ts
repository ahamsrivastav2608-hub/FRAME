"use server";

import { auth } from "@/lib/auth/server";
import { recordSignIn } from "@/lib/sheets-jobs";
import { redirect } from "next/navigation";

export async function signInWithEmail(
  _prevState: { error: string } | null,
  formData: FormData
) {
  const email = (formData.get("email") as string | null)?.trim() ?? "";
  const password = (formData.get("password") as string | null) ?? "";

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const { data, error } = await auth.signIn.email({
    email,
    password,
  });

  if (error) {
    return { error: error.message || "Failed to sign in." };
  }

  await recordSignIn(data?.user?.name ?? "", email);
  redirect("/student");
}
