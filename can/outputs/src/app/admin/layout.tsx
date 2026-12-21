import Link from "next/link";
import { BarChart3, Film, Settings2, Users } from "lucide-react";
import { LiveRefresh } from "./live-refresh";

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <main className="admin-shell">
    <aside className="admin-side">
      <Link className="wordmark" href="/">FRAME<span>®</span></Link>
      <div className="side-label">WORKSPACE</div>
      <Link className="admin-item" href="/admin"><BarChart3 size={16}/> Overview</Link>
      <Link className="admin-item" href="/admin/submissions"><Film size={16}/> Submissions</Link>
      <Link className="admin-item" href="/admin/students"><Users size={16}/> Students</Link>
      <Link className="admin-item" href="/admin/settings"><Settings2 size={16}/> Event details</Link>
      <Link className="admin-item" href="/">← Public website</Link>
    </aside>
    <section className="admin-main">
      <header className="admin-top"><span>CONTEST WORKSPACE</span><LiveRefresh/></header>
      <div className="admin-content">{children}</div>
    </section>
  </main>;
}
