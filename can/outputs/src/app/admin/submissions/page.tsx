import Link from "next/link";
import { getContestOverview } from "@/lib/contest-data";

export default async function SubmissionSummary() {
  const data = await getContestOverview();
  return <>
    <div className="admin-heading"><div><div className="section-kicker">SUBMISSIONS</div><h1>Submission breakdown<span>.</span></h1><p>Live counts from the database.</p></div></div>
    <div className="table-card"><div className="table-heading"><h2>By status</h2></div>
      <div className="status-breakdown">{["SUBMITTED", "UNDER_REVIEW", "SELECTED", "REJECTED"].map((status) => <div key={status}><span>{status.replaceAll("_", " ")}</span><b>{data.statuses.find((s) => s.status === status)?._count._all ?? 0}</b></div>)}</div>
    </div>
    <div className="table-card"><div className="table-heading"><h2>Daily submissions</h2></div>
      <div className="status-breakdown">{[...data.days].reverse().map((day) => <div key={day.date}><span>{day.date} UTC</span><b>{day.count}</b></div>)}</div>
    </div>
    <Link className="under-link" href="/admin">← Back to overview</Link>
  </>;
}
