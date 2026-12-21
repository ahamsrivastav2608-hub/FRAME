"use client";
import Link from "next/link";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return <div className="submit-panel">
    <h2>Contest data couldn’t be loaded</h2>
    <p>Check the database connection and try again.</p>
    <button className="button button-primary" onClick={reset}>Try again</button>
    <div><Link className="under-link" href="/">← Public website</Link></div>
  </div>;
}
