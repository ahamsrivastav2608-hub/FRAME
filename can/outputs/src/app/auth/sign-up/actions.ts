"use server";

import { auth } from "@/lib/auth/server";
import { recordSignIn } from "@/lib/sheets-jobs";
import { redirect } from "next/navigation";

export async function signUpWithEmail(
  _prevState: { error: string } | null,
  formData: FormData
) {
  const name = (formData.get("name") as string | null)?.trim() ?? "";
  const email = (formData.get("email") as string | null)?.trim() ?? "";
  const password = (formData.get("password") as string | null) ?? "";

  if (formData.get("consent") !== "on") {
    return { error: "Please confirm your consent to continue." };
  }
  if (!name || !email || !password) {
    return { error: "Name, email, and password are required." };
  }

  const { error } = await auth.signUp.email({
    name,
    email,
    password,
  });

  if (error) {
    return { error: error.message || "Failed to create account." };
  }

  await recordSignIn(name, email);
  redirect("/student");
}
