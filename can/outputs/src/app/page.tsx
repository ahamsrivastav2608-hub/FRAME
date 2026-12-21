import { ArrowDown, ArrowUpRight, Play, Sparkles } from "lucide-react";
import { Countdown } from "./countdown";
import StudentGuide from "./student-guide";
import { formatEventDate, getPublicEvent } from "@/lib/public-event";

export const dynamic = "force-dynamic";

export default async function Home() {
  const settings = await getPublicEvent();
  const name = settings?.eventName && settings.eventName !== "[Event Name]" ? settings.eventName : "FRAME";
  const topic = settings?.topic || "[Video topic]";
  const deadline = formatEventDate(settings?.deadline ?? null, settings?.timezone ?? "Asia/Kolkata");
  const rules = settings?.rules.length ? settings.rules : ["[Video duration and format]", "[Original work requirements]", settings?.eligibility || "[Eligibility]"];
  const prizes = settings?.prizes.length ? settings.prizes : ["[Grand prize]", "[Runner up prize]", "[Additional prize]"];
  const tickerWords = ["MAKE SOMETHING", "MEAN SOMETHING", "SHOW US YOUR WORLD", "MAKE SOMETHING", "MEAN SOMETHING"];
  const faqs = [
    ["Who can enter?", settings?.eligibility || "[Eligibility]"],
    ["How do I send my film?", "Upload your video or share a Google Drive link from your student dashboard."],
    ["Can I update my entry?", "You can replace your entry while submissions are open and before the deadline."],
    ["Can I film on a phone?", "A phone is a great tool for learning. Check the event rules for any format limits."],
    ["What if my upload fails?", "Check your connection and try again well before the deadline, or contact the organisers."],
  ];

  return <main>
    <nav className="nav wrap">
      <a className="wordmark" href="#top">{name}<span>®</span></a>
      <div className="navlinks"><a href="/about">About</a><a href="/rules">Rules</a><a href="/prizes">Prizes</a><a href="#guide">How to enter</a><a href="/faq">FAQ</a></div>
      <a className="nav-cta" href="/register">Enter the challenge <ArrowUpRight size={15}/></a>
    </nav>

    <section className="hero wrap" id="top">
      <div className="hero-copy">
        <div className="eyebrow"><i/>PRO FILMING CHALLENGE</div>
        <h1>A new point<br/>of <span>view.</span></h1>
        <p className="hero-intro">{settings?.bannerText && settings.bannerText !== "[Banner text]" ? settings.bannerText : "One prompt. Your perspective. A short film that makes us see things differently."}</p>
        <div className="hero-actions"><a className="button button-primary" href="/register">Make your entry <ArrowUpRight size={16}/></a><a className="text-link" href="/rules"><span className="play"><Play size={12} fill="currentColor"/></span> Explore the brief</a></div>
        <div className="hero-foot"><span><b>01</b> OPEN CALL</span><span><Countdown deadline={settings?.deadline?.toISOString() ?? null}/></span></div>
      </div>
      <div className="hero-art"><div className="orb orb-one"/><div className="orb orb-two"/><div className="art-ring ring-a"/><div className="art-ring ring-b"/><div className="art-label">A FILM CAN<br/>CHANGE THE<br/><em>FRAME.</em></div><div className="art-index">F / 01</div><div className="art-cross">✳</div><div className="art-caption">FIG. 01 — YOUR TAKE</div></div>
      <div className="hero-scroll"><ArrowDown size={13}/> SCROLL TO EXPLORE</div>
    </section>

    <section className="ticker"><div className="ticker-track">
      {[0, 1].map((half) => <span key={half} aria-hidden={half === 1}>{tickerWords.map((word, i) => <span key={i}>{word} <b>◆</b> </span>)}</span>)}
    </div></section>

    <section className="section wrap" id="challenge">
      <div className="section-kicker">01 — THE CHALLENGE</div>
      <div className="challenge-layout">
        <div><h2>Every great story<br/>starts with a <span>spark.</span></h2><p className="muted large">Explore the contest topic through your own creative lens.</p><a className="under-link" href="#guide">See how to enter <ArrowUpRight size={15}/></a></div>
        <div className="prompt-card"><div className="prompt-top"><span>THE PROMPT</span><Sparkles size={17}/></div><div className="prompt-quote">“{topic}”</div><div className="prompt-bottom"><span>HOW DO YOU SEE IT?</span><span>F / 001</span></div></div>
      </div>
    </section>

    <section className="details-band" id="details"><div className="wrap details-inner">
      <div className="section-kicker">02 — THE DETAILS</div>
      <div className="detail-grid">{rules.map((rule, i) => <div className="detail" key={i}><div className="detail-no">{String(i + 1).padStart(2, "0")}</div><h3>{i === 0 ? "Video rules" : i === 1 ? "Entry requirements" : "Eligibility"}</h3><p>{rule}</p></div>)}<div className="detail"><div className="detail-no">⌁</div><h3>Deadline</h3><p>{deadline}</p></div></div>
    </div></section>

    <section className="section wrap prizes" id="prizes"><div className="section-kicker">03 — WHAT’S IN IT FOR YOU</div><div className="prize-layout">
      <div><h2>Your story<br/>deserves a <span>stage.</span></h2><p className="muted">Explore the contest prizes below.</p></div>
      <div className="prize-cards">{prizes.map((prize, i) => <div className={i === 0 ? "prize-card featured" : "prize-card"} key={i}><span>PRIZE {String(i + 1).padStart(2, "0")}</span><strong>{prize}</strong></div>)}</div>
    </div></section>

    <StudentGuide />

    <section className="timeline"><div className="wrap timeline-inner"><div className="section-kicker">04 — MARK YOUR CALENDAR</div><h2>From idea to <span>impact.</span></h2>
      <div className="timeline-row"><div><i className="dot active"/><span>OPEN CALL</span><strong>Submissions</strong><small>{settings?.submissionsOpen ? "Accepting entries" : "Currently closed"}</small></div><div><i className="dot"/><span>{deadline}</span><strong>Submission deadline</strong></div><div><i className="dot"/><span>AFTER SUBMISSION</span><strong>Review period</strong></div><div><i className="dot"/><span>TO BE ANNOUNCED</span><strong>Results</strong></div></div>
    </div></section>

    <section className="faq wrap" id="faq"><div><div className="section-kicker">05 — GOOD TO KNOW</div><h2>A few quick<br/><span>answers.</span></h2></div>
      <div className="faq-list">
        {faqs.map(([question, answer], i) => <details open={i === 0} key={question}><summary>{question}<span>+</span></summary><p>{answer}</p></details>)}
      </div>
    </section>

    <section className="final-cta"><div className="wrap final-inner"><div className="section-kicker">YOUR FRAME IS WAITING</div><h2>Make us <span>see.</span></h2><a href="/register" className="button button-light">Enter the challenge <ArrowUpRight size={16}/></a><div className="cta-orbit"/></div></section>
    <footer className="footer wrap"><a className="wordmark" href="#top">{name}<span>®</span></a><span>STUDENT FILM CHALLENGE</span><div><a href="/contact">CONTACT</a><a href="/privacy">PRIVACY</a><a href="/login">LOGIN</a><a href="/admin">ADMIN ↗</a></div></footer>
  </main>;
}