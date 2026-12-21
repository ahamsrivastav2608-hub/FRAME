"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { signInWithEmail } from "./actions";

export default function SignInPage() {
  const [state, formAction, isPending] = useActionState(signInWithEmail, null);

  return (
    <main className="form-page">
      <Link href="/" className="form-back">
        <ArrowLeft size={15} /> BACK TO FRAME
      </Link>
      <div className="form-shell">
        <div className="form-brand">
          FRAME<span>®</span>
          <i>NEON AUTH · SIGN IN</i>
        </div>
        <div className="form-content">
          <div className="section-kicker">WELCOME BACK</div>
          <h1>
            Sign in
            <br />
            <em>to your account.</em>
          </h1>
          <p className="muted">
            Sign in with your email and password.
          </p>
          <form action={formAction}>
            <label>
              EMAIL ADDRESS
              <input
                name="email"
                required
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
              />
            </label>
            <label>
              PASSWORD
              <input
                name="password"
                required
                type="password"
                placeholder="Your password"
                autoComplete="current-password"
              />
            </label>
            {state?.error && (
              <p className="inline-note" role="alert">
                {state.error}
              </p>
            )}
            <button
              className="button button-primary"
              type="submit"
              disabled={isPending}
            >
              {isPending ? "Signing in..." : "Sign in"}{" "}
              <ArrowUpRight size={15} />
            </button>
          </form>
          <p className="form-switch">
            New here? <Link href="/auth/sign-up">Create an account</Link>
          </p>
        </div>
        <div className="form-note">
          MANAGED BETTER AUTH POWERED BY NEON.
        </div>
      </div>
    </main>
  );
}
