import { Shell } from "@/components/shell";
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
    ["/admin/rotation", "Shift teams & rotation"],
    ["/admin/shifts", "Shift master"],
    ["/admin/holidays", "Holiday calendar"],
    ["/admin/settings", "Rules & settings"],
    ["/admin/audit", "Audit trail"],
  ];
  return (
    <Shell
      org={process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC"}
      nav={nav.filter(([, , show]) => show).map(([href, label, , count]) => ({ href, label, count }))}
      extra={hasRole(u, "HOD") && !u.roles.includes("ADMIN") ? [{ href: "/admin/delegations", label: "Delegate approvals" }] : []}
      admin={u.roles.includes("ADMIN") ? admin.map(([href, label]) => ({ href, label })) : []}
      user={{
        name: u.name,
        subtitle: `${u.designation} · ${u.roles.filter((r) => r !== "EMPLOYEE").join(", ").replace(/_/g, " ") || "Employee"}`,
        department: u.department.name,
      }}
      unread={unread}
      logout={logout}
    >
      {children}
    </Shell>
  );
}
