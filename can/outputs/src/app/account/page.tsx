import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/lib/auth/server";
import { signOutAction } from "./actions";

async function CurrentUserDetails() {
  const { data: session } = await auth.getSession();

  if (!session?.user) {
    return (
      <div className="form-content">
        <div className="section-kicker">NOT SIGNED IN</div>
        <h1>
          No active
          <br />
          <em>session.</em>
        </h1>
        <p className="muted">Sign up or sign in to view your account.</p>
        <p className="form-switch">
          <Link href="/auth/sign-up">Create an account</Link> ·{" "}
          <Link href="/auth/sign-in">Sign in</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="form-content">
      <div className="section-kicker">CURRENT USER</div>
      <h1>
        Signed in as
        <br />
        <em>{session.user.name}</em>
      </h1>
      <p className="muted">Email: {session.user.email}</p>
      <p className="muted">User ID: {session.user.id}</p>
      <p className="muted">
        Email verified: {session.user.emailVerified ? "Yes" : "No"}
      </p>
      <p><Link className="under-link" href="/student">Open student dashboard →</Link></p>
      <form action={signOutAction}>
        <button className="button button-primary" type="submit">
          Sign out
        </button>
      </form>
    </div>
  );
}

export default function AccountPage() {
  return (
    <main className="form-page">
      <Link href="/" className="form-back">
        <ArrowLeft size={15} /> BACK TO FRAME
      </Link>
      <div className="form-shell">
        <div className="form-brand">
          FRAME<span>®</span>
          <i>NEON AUTH · ACCOUNT</i>
        </div>
        <Suspense
          fallback={
            <div className="form-content">
              <p className="muted">Loading current user…</p>
            </div>
          }
        >
          <CurrentUserDetails />
        </Suspense>
        <div className="form-note">
          MANAGED BETTER AUTH POWERED BY NEON.
        </div>
      </div>
    </main>
  );
}
