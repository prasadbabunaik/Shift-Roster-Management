import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtDateTime } from "@/lib/time";
import { Empty, Flash, PageHeader } from "@/components/ui";
import { markAllReadAction } from "../../actions";

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireUser();
  const rows = await prisma.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <div>
      <Flash sp={sp} />
      <PageHeader title="Notifications" actions={<form action={markAllReadAction}><button className="btn-secondary">Mark all read</button></form>} />
      <div className="card divide-y divide-slate-100 p-0">
        {rows.length ? rows.map((n) => (
          <div key={n.id} className={`px-4 py-3 ${n.read ? "" : "bg-blue-50/60"}`}>
            <div className="flex justify-between gap-4">
              <div className="font-medium">{!n.read && <span className="mr-1 inline-block h-2 w-2 rounded-full bg-brand-600" />}{n.title}</div>
              <div className="shrink-0 text-xs text-slate-400">{fmtDateTime(n.createdAt)}</div>
            </div>
            <div className="text-sm text-slate-600">{n.body}</div>
            {n.link && <Link href={n.link} className="link text-xs">Open →</Link>}
          </div>
        )) : <Empty>No notifications.</Empty>}
      </div>
    </div>
  );
}
