"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { toast } from "sonner";
import { ICONS } from "@/components/shell";
import { useLanguage } from "@/components/providers";

/** Shows ?ok= / ?error= results as toasts (as the FTC portal does) and strips them from the URL. */
export function FlashToast({ ok, error }: { ok?: string; error?: string }) {
  const shown = useRef<string | null>(null);
  useEffect(() => {
    const key = `${ok ?? ""}|${error ?? ""}`;
    if ((!ok && !error) || shown.current === key) return;
    shown.current = key;
    if (error) toast.error(error, { duration: 8000 });
    else if (ok) toast.success(ok);
    const u = new URL(window.location.href);
    u.searchParams.delete("ok");
    u.searchParams.delete("error");
    window.history.replaceState(window.history.state, "", u.toString());
  }, [ok, error]);
  return null;
}

const PAGE_ICON: [string, string, string][] = [
  ["/admin/employees", "employees", "bg-violet-50 text-violet-600"],
  ["/admin/departments", "departments", "bg-indigo-50 text-indigo-600"],
  ["/admin/delegations", "delegation", "bg-sky-50 text-sky-600"],
  ["/admin/rotation", "rotation", "bg-cyan-50 text-cyan-600"],
  ["/admin/shifts", "shifts", "bg-teal-50 text-teal-600"],
  ["/admin/holidays", "holidays", "bg-rose-50 text-rose-600"],
  ["/admin/settings", "settings", "bg-slate-100 text-slate-600"],
  ["/admin/audit", "audit", "bg-slate-100 text-slate-600"],
  ["/shift-duty", "posting", "bg-indigo-50 text-indigo-600"],
  ["/roster", "roster", "bg-blue-50 text-blue-600"],
  ["/leave", "leave", "bg-emerald-50 text-emerald-600"],
  ["/availability", "availability", "bg-amber-50 text-amber-600"],
  ["/replacements", "replacements", "bg-orange-50 text-orange-600"],
  ["/approvals", "approvals", "bg-violet-50 text-violet-600"],
  ["/reports", "reports", "bg-emerald-50 text-emerald-600"],
  ["/notifications", "notifications", "bg-blue-50 text-blue-600"],
  ["/profile", "profile", "bg-blue-50 text-blue-600"],
  ["/", "dashboard", "bg-blue-50 text-blue-600"],
];

/** Page heading with the coloured icon tile used on FTC portal pages. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  const path = usePathname();
  const { t } = useLanguage();
  const [, icon, tone] = PAGE_ICON.find(([p]) => (p === "/" ? path === "/" : path === p || path.startsWith(p + "/"))) ?? PAGE_ICON[PAGE_ICON.length - 1];
  const Icon = ICONS[icon];
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="size-5" aria-hidden />
        </div>
        <div className="min-w-0">
          <h1 className="page-title leading-tight">{t(title)}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
