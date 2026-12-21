import Link from "next/link";
import { db } from "@/lib/db";

export default async function StudentSummary() {
  const count = await db.user.count();
  const withEntry = await db.user.count({ where: { submission: { isNot: null } } });
  return <>
    <div className="admin-heading"><div><div className="section-kicker">STUDENTS</div><h1>Registration summary<span>.</span></h1><p>Live registration counts from the database.</p></div></div>
    <div className="table-card"><div className="status-breakdown"><div><span>Registered students</span><b>{count}</b></div><div><span>Students with a submission</span><b>{withEntry}</b></div><div><span>Students without a submission</span><b>{count - withEntry}</b></div></div></div>
    <Link className="under-link" href="/admin/submissions">View submission summary →</Link>
  </>;
}
