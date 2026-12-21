import Link from "next/link";
import { CircleCheck, Clock3, Film, Users } from "lucide-react";
import { getContestOverview } from "@/lib/contest-data";

export default async function AdminOverview() {
  const overview = await getContestOverview();
  const awaiting = overview.statuses.find((s) => s.status === "SUBMITTED")?._count._all ?? 0;
  const metrics = [
    { label: "REGISTRATIONS", value: overview.registrations, icon: Users, href: "/admin/students" },
    { label: "SUBMISSIONS", value: overview.submissions, icon: Film, href: "/admin/submissions" },
    { label: "TODAY (UTC)", value: overview.todaySubmissions, icon: Clock3, href: "/admin/submissions" },
    { label: "AWAITING REVIEW", value: awaiting, icon: CircleCheck, href: "/admin/submissions" },
  ];
  const max = Math.max(1, ...overview.days.map((d) => d.count));
  return <>
    <div className="admin-heading"><div><div className="section-kicker">DATABASE OVERVIEW</div><h1>Contest overview<span>.</span></h1><p>Live totals from the contest database. Updates every 30 seconds.</p></div></div>
    <div className="metric-grid">{metrics.map(({ label, value, icon: Icon, href }) =>
      <Link className="metric-card" href={href} key={label}><div><span>{label}</span><Icon size={16}/></div><b>{value.toLocaleString()}</b><small>View details →</small></Link>
    )}</div>
    <div className="table-card"><div className="table-heading"><div><h2>Submissions over time</h2><p>Daily totals for the last 30 days, in UTC.</p></div></div>
      <div className="overview-chart" aria-label="Daily submission counts">
        {overview.days.map((day) => <div key={day.date} title={`${day.date}: ${day.count}`} style={{ height: `${Math.max(2, day.count / max * 100)}%` }}/>)}
      </div>
    </div>
    <div className="table-card"><div className="table-heading"><div><h2>Review status</h2><p>Current submission counts.</p></div><Link className="export-btn" href="/admin/submissions">View breakdown →</Link></div>
      <div className="status-breakdown">{["SUBMITTED", "UNDER_REVIEW", "SELECTED", "REJECTED"].map((status) => <div key={status}><span>{status.replaceAll("_", " ")}</span><b>{overview.statuses.find((s) => s.status === status)?._count._all ?? 0}</b></div>)}</div>
    </div>
  </>;
}
