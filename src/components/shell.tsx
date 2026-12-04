"use client";

/* Application frame modelled on the FTC Communication Portal ("demo1" layout):
 * fixed light-blue sidebar that collapses to icons and expands on hover, fixed header
 * with gradient accent line and page title, language switch, admin presence + "View as",
 * session inactivity timer, notification bell popover, user menu, mobile drawer and footer. */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import {
  Bell, BarChart3, BriefcaseBusiness, CalendarDays, CalendarOff, CalendarRange, CheckCheck, ChevronFirst, Clock, ClipboardCheck,
  Building2, Eye, FileSpreadsheet, History, Languages, LayoutDashboard, LogOut, Menu, Plane, RefreshCcw,
  Repeat, Settings, ShieldCheck, Timer, User, UserCog, Users, X, type LucideIcon,
} from "lucide-react";
import { useLanguage } from "@/components/providers";
import { LANGUAGES } from "@/lib/i18n";

export const ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard, roster: CalendarDays, leave: Plane, availability: CalendarOff, replacements: RefreshCcw,
  approvals: ClipboardCheck, reports: FileSpreadsheet, notifications: Bell, delegation: UserCog, employees: Users,
  departments: Building2, rotation: Repeat, shifts: Timer, holidays: CalendarRange, settings: Settings, audit: History,
  profile: User, chart: BarChart3, posting: BriefcaseBusiness,
};

export type NavItem = { href: string; label: string; icon: string; count?: number };
export type NavSection = { heading: string; items: NavItem[] };
type ShellUser = { id: string; name: string; email: string; designation: string; department: string; roleLabel: string };

const IDLE_MS = Number(process.env.NEXT_PUBLIC_IDLE_MINUTES ?? 30) * 60 * 1000;
const COLLAPSE_KEY = "srm_sidebar_collapse";

function matchItem(sections: NavSection[], path: string) {
  let best: { item: NavItem; heading: string } | null = null;
  for (const s of sections)
    for (const i of s.items) {
      const hit = i.href === "/" ? path === "/" : path === i.href || path.startsWith(i.href + "/");
      if (hit && (!best || i.href.length > best.item.href.length)) best = { item: i, heading: s.heading };
    }
  return best;
}

export function Shell(props: {
  org: string;
  sections: NavSection[];
  user: ShellUser;
  realAdmin: boolean;
  viewingAs: string | null;
  unread: number;
  logout: () => Promise<void>;
  setViewAs: (role: string) => Promise<void>;
  children: ReactNode;
}) {
  const path = usePathname();
  const { t } = useLanguage();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  // Body classes drive the demo1 layout CSS (sidebar width, header offset, transitions).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(COLLAPSE_KEY);
      if (saved !== null) setCollapsed(saved === "1");
    } catch {}
    const b = document.body.classList;
    b.add("demo1");
    const timer = setTimeout(() => b.add("layout-initialized"), 600);
    const onScroll = () => setScrolled(window.scrollY > 0);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      b.remove("demo1", "sidebar-collapse", "layout-initialized");
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  useEffect(() => {
    document.body.classList.toggle("sidebar-collapse", collapsed);
  }, [collapsed]);
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
  }, [drawer]);

  const toggleCollapse = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  };

  const current = matchItem(props.sections, path);
  const pageTitle = current ? t(current.item.label) : path.startsWith("/profile") ? t("My profile") : t("Regional Shift Roster");
  const pageSub = current ? t(current.heading) : props.org;

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside className="sidebar fixed inset-y-0 start-0 z-50 hidden shrink-0 flex-col items-stretch border-e border-blue-100 bg-blue-50 lg:flex" aria-label="Main navigation">
        <div className="sidebar-header relative flex shrink-0 items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-full.png" alt="Grid India" className="default-logo h-9 w-auto max-w-none object-contain" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-icon.png" alt="Grid India" className="small-logo h-9 w-auto max-w-none object-contain" />
          </Link>
          <button
            type="button"
            onClick={toggleCollapse}
            aria-label="Collapse or expand sidebar"
            className={`absolute start-full top-1/2 inline-flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border border-input bg-background text-muted-foreground shadow-xs hover:text-foreground ${collapsed ? "rotate-180" : ""}`}
          >
            <ChevronFirst className="size-4" />
          </button>
        </div>
        <div className="overflow-hidden">
          <div className="w-(--sidebar-default-width)">
            <SidebarMenu sections={props.sections} path={path} />
          </div>
        </div>
        <div className="mt-auto overflow-hidden border-t border-blue-100 px-5 py-3 text-[10px] whitespace-nowrap text-slate-500" data-slot="menu-title">
          {props.org} · {t("Regional Shift Roster")}
        </div>
      </aside>

      <div className="wrapper flex min-h-screen max-w-full min-w-0 grow flex-col">
        {/* ── Fixed header ── */}
        <header className={`header fixed end-0 start-0 top-0 z-40 flex shrink-0 flex-col bg-background transition-shadow ${scrolled ? "border-b border-border shadow-sm" : "border-b border-transparent"}`}>
          <div className="h-[3px] w-full shrink-0" style={{ background: "linear-gradient(90deg, transparent 0%, #3b82f6 15%, #06b6d4 50%, #3b82f6 85%, transparent 100%)" }} />
          <div className="flex flex-1 items-center justify-between gap-2 px-3 sm:px-4 lg:gap-4 lg:px-6">
            {/* Mobile: logo + hamburger */}
            <div className="flex min-w-0 items-center gap-1.5 lg:hidden">
              <Link href="/" className="shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-icon.png" alt="Grid India" className="h-8 w-auto object-contain" />
              </Link>
              <button onClick={() => setDrawer(true)} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Open menu" aria-expanded={drawer}>
                <Menu className="size-5" />
              </button>
              <span className="truncate text-sm font-semibold">{pageTitle}</span>
            </div>
            {/* Desktop: page title with accent bar */}
            <div className="hidden min-w-0 items-center gap-3 lg:flex">
              <div className="h-5 w-[3px] rounded-full bg-primary/70" />
              <div className="flex min-w-0 flex-col gap-0.5 leading-none">
                <span className="truncate text-sm font-semibold text-foreground">{pageTitle}</span>
                <span className="truncate text-[10px] tracking-wide text-muted-foreground">{pageSub} · {props.user.department}</span>
              </div>
            </div>
            {/* Right cluster */}
            <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3">
              <LanguageSwitcher />
              {props.realAdmin && <PresenceChip />}
              {props.realAdmin && <ViewAsBar viewingAs={props.viewingAs} setViewAs={props.setViewAs} />}
              <div className="hidden h-5 w-px bg-border lg:block" />
              <SessionTimer logout={props.logout} />
              <NotificationBell initialUnread={props.unread} />
              <UserMenu user={props.user} isAdmin={props.realAdmin && !props.viewingAs} logout={props.logout} />
            </div>
          </div>
          {props.viewingAs && (
            <div className="flex items-center justify-center gap-2 border-t border-amber-200 bg-amber-50 px-3 py-1 text-[11px] text-amber-900 lg:hidden">
              <Eye className="size-3.5" /> {t("Viewing as")} <b>{props.viewingAs.replace(/_/g, " ")}</b>
              <button className="underline" onClick={() => props.setViewAs("")}>Return to admin</button>
            </div>
          )}
        </header>

        <Heartbeat />
        <main className="min-w-0 grow px-3 pt-4 pb-8 sm:px-4 lg:px-6 lg:pt-5">{props.children}</main>

        <footer className="footer border-t border-border no-print">
          <div className="flex flex-col items-center justify-between gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:text-sm lg:px-6">
            <div className="flex items-center gap-1.5">
              <span>{new Date().getFullYear()} &copy;</span>
              <span className="font-medium text-secondary-foreground">Grid India</span>
              <span className="mx-1 opacity-40">·</span>
              <span>{props.org} {t("Regional Shift Roster")}</span>
            </div>
            <span>{t("Leave & Shift Replacement Management")}</span>
          </div>
        </footer>
      </div>

      {/* ── Mobile drawer ── */}
      {drawer && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setDrawer(false)} aria-hidden />
          <div className="fixed inset-y-0 start-0 z-50 flex w-[280px] max-w-[85vw] flex-col overflow-y-auto border-e border-border bg-background lg:hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-full.png" alt="Grid India" className="h-8 w-auto object-contain" />
              <button onClick={() => setDrawer(false)} className="rounded-md p-1.5 text-muted-foreground hover:bg-accent" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            <div className="border-b border-border px-5 py-3">
              <div className="text-sm font-semibold">{props.user.name}</div>
              <div className="text-xs text-muted-foreground">{props.user.roleLabel}</div>
            </div>
            <SidebarMenu sections={props.sections} path={path} />
            <div className="mt-auto flex items-center justify-between gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">
              {t("Language")} <LanguageSwitcher always />
            </div>
            <div className="border-t border-border p-3">
              <form action={props.logout}>
                <button className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10">
                  <LogOut className="size-4" /> {t("Sign out")}
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function SidebarMenu({ sections, path }: { sections: NavSection[]; path: string }) {
  const { t } = useLanguage();
  const active = matchItem(sections, path)?.item.href;
  return (
    <nav className="flex grow flex-col overflow-y-auto px-3 py-3 lg:max-h-[calc(100vh-7.5rem)]">
      {sections.map((s) => (
        <div key={s.heading} className="space-y-px">
          <div data-slot="menu-label" className="px-2 pt-4 pb-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase first:pt-1">
            {t(s.heading)}
          </div>
          {s.items.map((i) => {
            const Icon = ICONS[i.icon] ?? LayoutDashboard;
            const on = i.href === active;
            return (
              <Link
                key={i.href}
                href={i.href}
                data-slot="menu-item"
                aria-current={on ? "page" : undefined}
                title={t(i.label)}
                className={`relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors lg:h-8 ${on ? "bg-primary/8 font-semibold text-primary" : "text-slate-600 hover:bg-blue-100 hover:text-slate-900"}`}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span data-slot="menu-title" className="truncate">{t(i.label)}</span>
                {!!i.count && (
                  <span data-slot="badge" className="ms-auto rounded-full bg-amber-400 px-1.5 text-[10px] leading-4 font-bold text-slate-900">
                    {i.count}
                  </span>
                )}
                {!!i.count && <span data-slot="menu-dot" className="absolute top-1 start-8 hidden size-2 rounded-full bg-amber-500" />}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function LanguageSwitcher({ always = false }: { always?: boolean }) {
  const { lang, setLang } = useLanguage();
  return (
    <div className={`${always ? "inline-flex" : "hidden sm:inline-flex"} items-center gap-1 rounded-lg border border-border bg-background p-0.5`} title="Language">
      <Languages className="mx-1 size-3.5 shrink-0 text-muted-foreground" />
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code)}
          aria-pressed={lang === l.code}
          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${lang === l.code ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}

/** Sends a heartbeat every minute while the tab is visible (feeds the admin "viewing now" chip). */
function Heartbeat() {
  useEffect(() => {
    const beat = () => {
      if (document.visibilityState === "visible")
        fetch("/api/presence", { method: "POST" })
          .then(() => window.dispatchEvent(new Event("srm:heartbeat")))
          .catch(() => {});
    };
    beat();
    const id = setInterval(beat, 60_000);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", beat);
    };
  }, []);
  return null;
}

type Viewer = { id: string; name: string; designation: string; roles: string[] };

function PresenceChip() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ count: number; viewers: Viewer[]; self: string | null }>({ count: 0, viewers: [], self: null });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/presence", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && !cancelled && setData(j))
        .catch(() => {});
    };
    // Refresh after each of this tab's heartbeats (so it always counts itself) and every 30s.
    window.addEventListener("srm:heartbeat", load);
    const id = setInterval(load, 30_000);
    return () => {
      cancelled = true;
      window.removeEventListener("srm:heartbeat", load);
      clearInterval(id);
    };
  }, []);
  useOutside(box, open, () => setOpen(false));
  return (
    <div ref={box} className="relative hidden md:block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Users currently using the roster"
        className="flex h-8 items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2 text-emerald-800 transition-colors hover:bg-emerald-100"
      >
        <span className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
          <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
        </span>
        <span className="text-[11px] font-semibold whitespace-nowrap tabular-nums">{data.count} {t("viewing now")}</span>
      </button>
      {open && (
        <div className="absolute end-0 z-[60] mt-1.5 w-64 overflow-hidden rounded-lg border border-border bg-popover shadow-lg">
          <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
            <Eye className="size-3.5 text-emerald-600" />
            <span className="text-[11px] font-semibold">Viewing now</span>
            <span className="ms-auto text-[10px] text-muted-foreground">{data.count} online</span>
          </div>
          <div className="max-h-72 overflow-auto py-1">
            {data.viewers.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-muted-foreground">No one is viewing right now.</div>
            ) : (
              data.viewers.map((v) => (
                <div key={v.id} className="flex items-center gap-2 px-3 py-1.5 hover:bg-accent">
                  <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-medium">
                      {v.name}
                      {v.id === data.self && <span className="text-[10px] font-normal text-muted-foreground"> (you)</span>}
                    </div>
                    <div className="truncate text-[10px] text-muted-foreground">{v.designation}</div>
                  </div>
                  <span className="ms-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-600">
                    {(v.roles.find((r) => r !== "EMPLOYEE") ?? "EMPLOYEE").replace(/_/g, " ")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const VIEW_AS = [
  ["HOD", "HoD"],
  ["SHIFT_INCHARGE", "Shift In-charge"],
  ["EMPLOYEE", "Employee"],
];

function ViewAsBar({ viewingAs, setViewAs }: { viewingAs: string | null; setViewAs: (r: string) => Promise<void> }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = (role: string) =>
    start(async () => {
      await setViewAs(role);
      router.refresh();
    });
  return (
    <div
      title="Preview the application as another role (administrators only)"
      className={`hidden h-8 items-center gap-1.5 rounded-md border pr-1 pl-2 md:flex ${viewingAs ? "border-amber-300 bg-amber-100 text-amber-900" : "border-border bg-background text-muted-foreground"}`}
    >
      <Eye className={`size-3.5 shrink-0 ${viewingAs ? "text-amber-700" : "text-slate-400"}`} />
      <span className="text-[11px] font-medium whitespace-nowrap">{viewingAs ? t("Viewing as") : t("View as")}</span>
      <select
        aria-label="View the application as another role"
        value={viewingAs ?? ""}
        onChange={(e) => change(e.target.value)}
        disabled={pending}
        className={`h-6 rounded border bg-transparent px-1 text-[11px] font-semibold focus:ring-2 focus:ring-ring/30 focus:outline-none ${viewingAs ? "border-amber-300 text-amber-900" : "border-input text-foreground"}`}
      >
        <option value="">Admin (you)</option>
        {VIEW_AS.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );
}

/** Inactivity timer: counts down from the last mouse/keyboard/touch activity, warns 2 minutes before, then signs out. */
function SessionTimer({ logout }: { logout: () => Promise<void> }) {
  const { t } = useLanguage();
  const last = useRef(Date.now());
  const [left, setLeft] = useState(IDLE_MS / 1000);
  const [warn, setWarn] = useState(false);
  const signedOut = useRef(false);
  const warnRef = useRef(false);

  useEffect(() => {
    const bump = () => {
      if (!warnRef.current) last.current = Date.now();
    };
    const events = ["mousedown", "keydown", "touchstart", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const id = setInterval(() => {
      const remaining = Math.max(0, IDLE_MS - (Date.now() - last.current));
      setLeft(Math.ceil(remaining / 1000));
      if (remaining <= 0 && !signedOut.current) {
        signedOut.current = true;
        void logout();
      }
    }, 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(id);
    };
  }, [logout]);

  useEffect(() => {
    const w = left > 0 && left <= 120;
    warnRef.current = w;
    setWarn(w);
  }, [left]);

  const stay = () => {
    last.current = Date.now();
    warnRef.current = false;
    setWarn(false);
    setLeft(IDLE_MS / 1000);
  };
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const danger = left <= 120;
  const color = danger ? "text-red-600" : left <= 300 ? "text-amber-600" : "text-foreground";
  return (
    <>
      <div className="hidden flex-col items-end gap-0.5 leading-none lg:flex" title="Signs out automatically after inactivity">
        <span className={`font-mono text-xs font-semibold tracking-tight tabular-nums ${color} ${danger ? "animate-pulse" : ""}`}>{mm}:{ss}</span>
        <span className="text-[10px] text-muted-foreground">{t("Session")}</span>
      </div>
      {warn && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[340px] space-y-4 rounded-xl border border-border bg-background p-6 text-center shadow-2xl">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-amber-200 bg-amber-100">
              <Clock className="size-6 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-semibold">Session expiring soon</p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                You have been inactive. You will be signed out in <span className="font-mono font-bold text-red-600">{mm}:{ss}</span>.
              </p>
            </div>
            <div className="flex gap-2">
              <form action={logout} className="flex-1">
                <button className="w-full rounded-md border border-border px-4 py-2 text-sm text-muted-foreground hover:bg-muted">Sign out</button>
              </form>
              <button onClick={stay} className="flex-1 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">Stay signed in</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

type Note = { id: string; kind: string; title: string; body: string; link: string | null; read: boolean; createdAt: string };

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function NotificationBell({ initialUnread }: { initialUnread: number }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(initialUnread);
  const [items, setItems] = useState<Note[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setUnread(initialUnread), [initialUnread]);

  const load = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    fetch("/api/notifications", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        setUnread(j.unread);
        setItems(j.items);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    const id = setInterval(load, 30_000);
    return () => clearInterval(id);
  }, [load]);
  useEffect(() => {
    if (open) load();
  }, [open, load]);
  useOutside(box, open, () => setOpen(false));

  const post = (body: object) => fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const markAll = async () => {
    await post({ all: true });
    setItems((xs) => xs?.map((x) => ({ ...x, read: true })) ?? null);
    setUnread(0);
    router.refresh();
  };
  const openItem = async (n: Note) => {
    setOpen(false);
    if (!n.read) {
      await post({ id: n.id });
      setUnread((u) => Math.max(0, u - 1));
    }
    router.push(n.link ?? "/notifications");
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label={`Notifications (${unread} unread)`}
        aria-expanded={open}
      >
        <Bell className="size-[18px]" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -end-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-background">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-[64px] z-50 overflow-hidden rounded-xl border border-border bg-popover shadow-lg sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold">{t("Notifications")}</span>
              {unread > 0 && <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">{unread} new</span>}
            </div>
            {unread > 0 && (
              <button onClick={markAll} className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline">
                <CheckCheck className="size-3.5" /> {t("Mark all read")}
              </button>
            )}
          </div>
          <div className="max-h-[60vh] divide-y divide-border overflow-y-auto">
            {items === null ? (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">Loading…</div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted-foreground">{t("No notifications.")}</div>
            ) : (
              items.map((n) => (
                <button key={n.id} onClick={() => openItem(n)} className={`flex w-full gap-3 px-4 py-3 text-start transition-colors hover:bg-accent ${n.read ? "" : "bg-blue-50/60"}`}>
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-primary"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className="text-[13px] leading-snug font-medium">{n.title}</span>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">{n.body}</span>
                  </span>
                </button>
              ))
            )}
          </div>
          <Link href="/notifications" onClick={() => setOpen(false)} className="block border-t border-border px-4 py-2.5 text-center text-xs font-medium text-primary hover:bg-accent">
            {t("View all")}
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu({ user, isAdmin, logout }: { user: ShellUser; isAdmin: boolean; logout: () => Promise<void> }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useOutside(box, open, () => setOpen(false));
  const initials = user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="group flex items-center gap-2 rounded-full" aria-label="Account menu" aria-expanded={open}>
        <div className="me-0.5 hidden flex-col items-end gap-0.5 leading-none xl:flex">
          <span className="text-xs font-semibold">{user.name.split(" ")[0]}</span>
          <span className="text-[10px] text-muted-foreground">{user.roleLabel}</span>
        </div>
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-primary/20 bg-primary/10 transition-colors group-hover:border-primary/40">
          <span className="text-xs leading-none font-bold text-primary">{initials}</span>
        </div>
      </button>
      {open && (
        <div className="absolute end-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-border bg-background shadow-lg">
          <div className="border-b border-border px-4 py-3">
            <p className="text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <p className="truncate text-xs text-muted-foreground">{user.designation}</p>
            <span className="mt-1.5 inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{user.roleLabel}</span>
          </div>
          <div className="py-1">
            <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-accent">
              <User className="size-4 text-muted-foreground" /> {t("Profile")}
            </Link>
            {isAdmin && (
              <Link href="/admin/settings" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-accent">
                <Settings className="size-4 text-muted-foreground" /> {t("Settings")}
              </Link>
            )}
            {isAdmin && (
              <Link href="/admin/audit" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2 text-sm hover:bg-accent">
                <ShieldCheck className="size-4 text-muted-foreground" /> {t("Audit trail")}
              </Link>
            )}
          </div>
          <div className="border-t border-border py-1">
            <form action={logout}>
              <button className="flex w-full items-center gap-2 px-4 py-2 text-sm text-destructive hover:bg-destructive/10">
                <LogOut className="size-4" /> {t("Sign out")}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function useOutside(ref: React.RefObject<HTMLElement | null>, active: boolean, close: () => void) {
  useEffect(() => {
    if (!active) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, active, close]);
}
