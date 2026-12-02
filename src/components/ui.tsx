import type { ReactNode } from "react";

export function Flash({ sp }: { sp: { ok?: string; error?: string } }) {
  if (sp.error) return <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{sp.error}</div>;
  if (sp.ok) return <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{sp.ok}</div>;
  return null;
}

const TONES: Record<string, string> = {
  green: "bg-green-100 text-green-800",
  red: "bg-red-100 text-red-800",
  amber: "bg-amber-100 text-amber-800",
  blue: "bg-blue-100 text-blue-800",
  slate: "bg-slate-100 text-slate-700",
  purple: "bg-purple-100 text-purple-800",
};

const STATUS_TONE: Record<string, string> = {
  APPROVED: "green", ACTIVE: "green", PENDING: "amber", PENDING_APPROVAL: "amber", REJECTED: "red",
  EXHAUSTED: "red", CANCELLED: "slate", WITHDRAWN: "slate", REPLACED: "purple",
};

export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  const t = tone ?? (typeof children === "string" ? STATUS_TONE[children] : undefined) ?? "slate";
  return <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-medium ${TONES[t]}`}>{typeof children === "string" ? children.replace(/_/g, " ") : children}</span>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, tone = "text-slate-800", href }: { label: string; value: number | string; tone?: string; href?: string }) {
  const body = (
    <div className="card h-full">
      <div className={`text-3xl font-bold ${tone}`}>{value}</div>
      <div className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
    </div>
  );
  return href ? <a href={href} className="block hover:opacity-90">{body}</a> : body;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-slate-400">{children}</p>;
}

export function categoryLabel(c: string) {
  return c === "IN_CHARGE" ? "Shift In-charge" : "Working level";
}
