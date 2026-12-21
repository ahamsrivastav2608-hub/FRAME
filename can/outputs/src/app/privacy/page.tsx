import Link from "next/link";

export default function Privacy() {
  return <main className="privacy wrap">
    <Link className="wordmark" href="/">FRAME<span>®</span></Link>
    <div className="section-kicker">CONTEST INFORMATION</div>
    <h1>Privacy<span>.</span></h1>
    <p>The contest collects account details and video submissions to operate the challenge and communicate with participants.</p>
    <h2>Information collected</h2>
    <p>Registration uses your name, email and password. Submitting an entry records its video link and review status. Earlier accounts may contain a phone number.</p>
    <h2>Questions</h2>
    <p>Contact information for the event organizer will appear on the contact page when available.</p>
    <Link className="under-link" href="/contact">Contact information →</Link>
    <div><Link className="under-link" href="/">← Back to home</Link></div>
  </main>;
}
