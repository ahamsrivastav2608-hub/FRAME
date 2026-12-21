"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { signUpWithEmail } from "./actions";

export default function SignUpPage() {
  const [state, formAction, isPending] = useActionState(signUpWithEmail, null);

  return (
    <main className="form-page">
      <Link href="/" className="form-back">
        <ArrowLeft size={15} /> BACK TO FRAME
      </Link>
      <div className="form-shell">
        <div className="form-brand">
          FRAME<span>®</span>
          <i>NEON AUTH · EMAIL SIGN-UP</i>
        </div>
        <div className="form-content">
          <div className="section-kicker">CREATE YOUR ACCOUNT</div>
          <h1>
            Join with
            <br />
            <em>your email.</em>
          </h1>
          <p className="muted">
            Sign up using Neon Managed Better Auth.
          </p>
          <form action={formAction}>
            <label>
              FULL NAME
              <input
                name="name"
                required
                placeholder="Your name"
                autoComplete="name"
              />
            </label>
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
                minLength={8}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            </label>
            <label className="consent">
              <input type="checkbox" name="consent" required/>
              <span>I agree to the <Link href="/privacy">privacy notice</Link> and consent to the use of my details for the contest.</span>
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
              {isPending ? "Creating account..." : "Create account"}{" "}
              <ArrowUpRight size={15} />
            </button>
          </form>
          <p className="form-switch">
            Already have an account? <Link href="/auth/sign-in">Sign in</Link>
          </p>
        </div>
        <div className="form-note">
          MANAGED BETTER AUTH POWERED BY NEON.
        </div>
      </div>
    </main>
  );
}
