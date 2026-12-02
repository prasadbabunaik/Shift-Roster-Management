import type { ReactNode } from "react";
import { FlashToast } from "./client-ui";

export { PageHeader } from "./client-ui";

export function Flash({ sp }: { sp: { ok?: string; error?: string } }) {
  return <FlashToast ok={sp.ok} error={sp.error} />;
}

const TONES: Record<string, string> = {
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  red: "bg-red-50 text-red-700 border-red-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  slate: "bg-slate-100 text-slate-700 border-slate-300",
  purple: "bg-violet-50 text-violet-700 border-violet-200",
};

const STATUS_TONE: Record<string, string> = {
  APPROVED: "green", ACTIVE: "green", PENDING: "amber", PENDING_APPROVAL: "amber", REJECTED: "red",
  EXHAUSTED: "red", CANCELLED: "slate", WITHDRAWN: "slate", REPLACED: "purple",
};

export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  const t = tone ?? (typeof children === "string" ? STATUS_TONE[children] : undefined) ?? "slate";
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${TONES[t] ?? TONES.slate}`}>
      {typeof children === "string" ? children.replace(/_/g, " ") : children}
    </span>
  );
}

/** Stat tile: tinted background, uppercase label, heavy number (FTC portal stats strip). */
const STAT_BG: Record<string, string> = {
  "text-green-700": "bg-emerald-50", "text-emerald-700": "bg-emerald-50", "text-red-600": "bg-red-50", "text-red-700": "bg-red-50",
  "text-amber-600": "bg-amber-50", "text-amber-700": "bg-amber-50", "text-brand-600": "bg-blue-50", "text-blue-700": "bg-blue-50",
  "text-purple-700": "bg-violet-50", "text-violet-700": "bg-violet-50",
};

export function Stat({ label, value, tone = "text-foreground", href }: { label: string; value: number | string; tone?: string; href?: string }) {
  const body = (
    <div className={`h-full rounded-xl border border-border p-4 transition-shadow ${STAT_BG[tone] ?? "bg-muted/30"} ${href ? "hover:shadow-md" : ""}`}>
      <p className="mb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className={`text-2xl font-black tabular-nums ${tone}`}>{value}</p>
    </div>
  );
  return href ? <a href={href} className="block">{body}</a> : body;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{children}</p>;
}

export function categoryLabel(c: string) {
  return c === "IN_CHARGE" ? "Shift In-charge" : "Working level";
}
