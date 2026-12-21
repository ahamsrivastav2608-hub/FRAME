import Link from "next/link";
import { notFound } from "next/navigation";
import { formatEventDate, getPublicEvent } from "@/lib/public-event";

const sections = ["about", "rules", "prizes", "faq", "contact"] as const;
type Section = (typeof sections)[number];
export const dynamic = "force-dynamic";

export default async function InformationPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section as Section)) notFound();
  const event = await getPublicEvent();
  const title = section[0].toUpperCase() + section.slice(1);
  return <main className="info-page wrap">
    <nav className="nav"><Link className="wordmark" href="/">FRAME<span>®</span></Link>
      <div className="info-nav">{sections.map((s) => <Link key={s} href={`/${s}`} aria-current={s === section ? "page" : undefined}>{s}</Link>)}</div>
    </nav>
    <div className="info-content"><div className="section-kicker">STUDENT FILM CHALLENGE</div><h1>{title}<span>.</span></h1>
      {section === "about" && <><p>{event?.bannerText === "[Banner text]" ? "A creative video challenge for student filmmakers." : event?.bannerText || "A creative video challenge for student filmmakers."}</p><h2>Contest topic</h2><p>{event?.topic || "[Video topic]"}</p><h2>Eligibility</h2><p>{event?.eligibility || "[Eligibility]"}</p><Link className="under-link" href="/rules">Read the rules →</Link></>}
      {section === "rules" && <><h2>Entry requirements</h2>{event?.rules.length ? <ol>{event.rules.map((rule, i) => <li key={i}>{rule}</li>)}</ol> : <p>Contest rules will be announced here.</p>}<h2>Deadline</h2><p>{formatEventDate(event?.deadline ?? null, event?.timezone ?? "Asia/Kolkata")}</p><Link className="under-link" href="/register">Register for the challenge →</Link></>}
      {section === "prizes" && <><h2>Contest prizes</h2>{event?.prizes.length ? <ol>{event.prizes.map((prize, i) => <li key={i}>{prize}</li>)}</ol> : <p>Prizes will be announced here.</p>}<Link className="under-link" href="/about">About the challenge →</Link></>}
      {section === "faq" && <div className="faq-list">
        <details open><summary>Who can enter?<span>+</span></summary><p>{event?.eligibility || "[Eligibility]"}</p></details>
        <details><summary>How do I submit a video?<span>+</span></summary><p>Sign in and use the student dashboard to upload a video or submit a Google Drive link.</p></details>
        <details><summary>When is the deadline?<span>+</span></summary><p>{formatEventDate(event?.deadline ?? null, event?.timezone ?? "Asia/Kolkata")}</p></details>
        <details><summary>Can I replace my entry?<span>+</span></summary><p>You can replace your entry while submissions are open and before the deadline.</p></details>
      </div>}
      {section === "contact" && <><p>Contest contact details will be announced here when the event organizer provides them.</p><Link className="under-link" href="/faq">Visit the FAQ →</Link></>}
      <div><Link className="under-link" href="/">← Back to home</Link></div>
    </div>
  </main>;
}
