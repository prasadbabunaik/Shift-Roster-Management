import { Shell, type NavSection } from "@/components/shell";
import { requireUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { logout, setViewAsAction } from "../actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const [unread, pendingApprovals] = await Promise.all([
    prisma.notification.count({ where: { userId: u.id, read: false } }),
    Promise.all([
      prisma.leaveRequest.count({ where: { approverId: u.id, status: "PENDING" } }),
      prisma.replacementAttempt.count({ where: { approverId: u.id, status: "PENDING" } }),
      prisma.shiftPosting.count({ where: { approverId: u.id, status: "PENDING" } }),
    ]).then((xs) => xs.reduce((a, b) => a + b, 0)),
  ]);
  const isAdmin = u.roles.includes("ADMIN");
  const isHod = hasRole(u, "HOD") || pendingApprovals > 0;

  const sections: NavSection[] = [
    {
      heading: "Main",
      items: [
        { href: "/", label: "Dashboard", icon: "dashboard" },
        { href: "/notifications", label: "Notifications", icon: "notifications", count: unread },
      ],
    },
    {
      heading: "Roster & Leave",
      items: [
        { href: "/roster", label: "Shift roster", icon: "roster" },
        { href: "/leave", label: "My leave", icon: "leave" },
        { href: "/availability", label: "My availability", icon: "availability" },
        { href: "/replacements", label: "Replacements", icon: "replacements" },
        { href: "/shift-duty", label: "Shift duty & days", icon: "posting" },
      ],
    },
  ];
  const approvals = [
    ...(isHod ? [{ href: "/approvals", label: "Approvals", icon: "approvals", count: pendingApprovals }] : []),
    ...(hasRole(u, "HOD", "SHIFT_INCHARGE") ? [{ href: "/reports", label: "Reports", icon: "reports" }] : []),
    ...(hasRole(u, "HOD") && !isAdmin ? [{ href: "/admin/delegations", label: "Delegate approvals", icon: "delegation" }] : []),
  ];
  if (approvals.length) sections.push({ heading: "Approvals", items: approvals });
  if (isAdmin)
    sections.push({
      heading: "Administration",
      items: [
        { href: "/admin/employees", label: "Employees & eligibility", icon: "employees" },
        { href: "/admin/departments", label: "Departments & HoDs", icon: "departments" },
        { href: "/admin/delegations", label: "HoD delegation", icon: "delegation" },
        { href: "/admin/rotation", label: "Shift teams & rotation", icon: "rotation" },
        { href: "/admin/shifts", label: "Shift master", icon: "shifts" },
        { href: "/admin/holidays", label: "Holiday calendar", icon: "holidays" },
        { href: "/admin/settings", label: "Rules & settings", icon: "settings" },
        { href: "/admin/audit", label: "Audit trail", icon: "audit" },
      ],
    });

  const roleLabel =
    u.roles.filter((r) => r !== "EMPLOYEE").map((r) => (r === "HOD" ? "HoD" : r === "SHIFT_INCHARGE" ? "Shift In-charge" : "Admin")).join(", ") || "Employee";

  return (
    <Shell
      org={process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC"}
      sections={sections}
      user={{ id: u.id, name: u.name, email: u.email, designation: u.designation, department: u.department.name, roleLabel }}
      realAdmin={u.realRoles.includes("ADMIN")}
      viewingAs={u.viewingAs}
      unread={unread}
      logout={logout}
      setViewAs={setViewAsAction}
    >
      {children}
    </Shell>
  );
}
