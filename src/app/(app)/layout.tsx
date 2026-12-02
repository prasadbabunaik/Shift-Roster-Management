import Link from "next/link";
import { requireUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logout } from "../actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const [unread, pendingApprovals] = await Promise.all([
    prisma.notification.count({ where: { userId: u.id, read: false } }),
    prisma.leaveRequest.count({ where: { approverId: u.id, status: "PENDING" } }).then(async (n) =>
      n + (await prisma.replacementAttempt.count({ where: { approverId: u.id, status: "PENDING" } })),
    ),
  ]);
  const isHod = hasRole(u, "HOD") || pendingApprovals > 0;
  const nav: [string, string, boolean, number?][] = [
    ["/", "Dashboard", true],
    ["/roster", "Shift roster", true],
    ["/leave", "My leave", true],
    ["/availability", "My availability", true],
    ["/replacements", "Replacements", true],
    ["/approvals", "Approvals", isHod, pendingApprovals],
    ["/reports", "Reports", hasRole(u, "HOD", "SHIFT_INCHARGE")],
    ["/notifications", "Notifications", true, unread],
  ];
  const admin: [string, string][] = [
    ["/admin/employees", "Employees & eligibility"],
    ["/admin/departments", "Departments & HoDs"],
    ["/admin/delegations", "HoD delegation"],
    ["/admin/shifts", "Shift master"],
    ["/admin/holidays", "Holiday calendar"],
    ["/admin/settings", "Rules & settings"],
    ["/admin/audit", "Audit trail"],
  ];
  return (
    <div className="flex min-h-screen">
      <nav className="w-60 shrink-0 bg-brand-900 text-slate-200">
        <div className="border-b border-white/10 px-4 py-4">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-blue-300">{process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC"}</div>
          <div className="font-semibold text-white">Regional Shift Roster</div>
        </div>
        <ul className="space-y-0.5 p-2 text-sm">
          {nav.filter(([, , show]) => show).map(([href, label, , count]) => (
            <li key={href}>
              <Link href={href} className="flex items-center justify-between rounded px-3 py-1.5 hover:bg-white/10">
                {label}
                {!!count && <span className="rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-slate-900">{count}</span>}
              </Link>
            </li>
          ))}
        </ul>
        {hasRole(u, "HOD") && !u.roles.includes("ADMIN") && (
          <ul className="p-2 text-sm"><li><Link href="/admin/delegations" className="block rounded px-3 py-1.5 hover:bg-white/10">Delegate approvals</Link></li></ul>
        )}
        {u.roles.includes("ADMIN") && (
          <>
            <div className="px-5 pt-3 text-[10px] font-semibold uppercase tracking-widest text-blue-300">Administration</div>
            <ul className="space-y-0.5 p-2 text-sm">
              {admin.map(([href, label]) => (
                <li key={href}><Link href={href} className="block rounded px-3 py-1.5 hover:bg-white/10">{label}</Link></li>
              ))}
            </ul>
          </>
        )}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-2.5">
          <div className="text-sm text-slate-500">{u.department.name}</div>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/profile" className="text-right leading-tight hover:underline">
              <div className="font-medium">{u.name}</div>
              <div className="text-xs text-slate-500">{u.designation} · {u.roles.filter((r) => r !== "EMPLOYEE").join(", ").replace(/_/g, " ") || "Employee"}</div>
            </Link>
            <form action={logout}><button className="btn-secondary btn-sm">Sign out</button></form>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
