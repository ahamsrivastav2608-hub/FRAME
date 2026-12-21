import Link from "next/link";
import { formatEventDate, getPublicEvent } from "@/lib/public-event";

export default async function EventDetails() {
  const event = await getPublicEvent();
  return <>
    <div className="admin-heading"><div><div className="section-kicker">EVENT</div><h1>Event details<span>.</span></h1><p>Current values shown on the public website.</p></div></div>
    <div className="table-card"><div className="status-breakdown">
      <div><span>Event name</span><b>{event?.eventName ?? "Not configured"}</b></div>
      <div><span>Topic</span><b>{event?.topic ?? "Not configured"}</b></div>
      <div><span>Deadline</span><b>{formatEventDate(event?.deadline ?? null, event?.timezone ?? "Asia/Kolkata")}</b></div>
      <div><span>Submissions</span><b>{event?.submissionsOpen ? "Open" : "Closed"}</b></div>
      <div><span>Eligibility</span><b>{event?.eligibility ?? "Not configured"}</b></div>
    </div></div>
    <Link className="under-link" href="/">View public website →</Link>
  </>;
}
