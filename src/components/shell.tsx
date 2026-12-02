"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export type NavItem = { href: string; label: string; count?: number };

/** Responsive app frame: static sidebar on desktop, slide-in drawer with a top bar on mobile. */
export function Shell(props: {
  org: string;
  nav: NavItem[];
  admin: NavItem[];
  extra: NavItem[];
  user: { name: string; subtitle: string; department: string };
  unread: number;
  logout: () => Promise<void>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  const isActive = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  const item = (n: NavItem) => (
    <li key={n.href}>
      <Link
        href={n.href}
        aria-current={isActive(n.href) ? "page" : undefined}
        className={`flex items-center justify-between rounded px-3 py-2.5 md:py-1.5 ${isActive(n.href) ? "bg-white/15 font-medium text-white" : "hover:bg-white/10"}`}
      >
        {n.label}
        {!!n.count && <span className="rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-slate-900">{n.count}</span>}
      </Link>
    </li>
  );

  return (
    <div className="flex min-h-screen">
      {open && <div className="fixed inset-0 z-30 bg-slate-900/50 md:hidden" onClick={() => setOpen(false)} aria-hidden />}
      <nav
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 overflow-y-auto bg-brand-900 text-slate-200 transition-transform duration-200 md:static md:w-60 md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-blue-300">{props.org}</div>
            <div className="font-semibold text-white">Regional Shift Roster</div>
          </div>
          <button className="rounded p-1 text-2xl leading-none text-slate-300 md:hidden" onClick={() => setOpen(false)} aria-label="Close menu">×</button>
        </div>
        <div className="border-b border-white/10 px-4 py-3 text-sm md:hidden">
          <div className="font-medium text-white">{props.user.name}</div>
          <div className="text-xs text-blue-200">{props.user.subtitle}</div>
        </div>
        <ul className="space-y-0.5 p-2 text-sm">{props.nav.map(item)}</ul>
        {props.extra.length > 0 && <ul className="p-2 text-sm">{props.extra.map(item)}</ul>}
        {props.admin.length > 0 && (
          <>
            <div className="px-5 pt-3 text-[10px] font-semibold uppercase tracking-widest text-blue-300">Administration</div>
            <ul className="space-y-0.5 p-2 text-sm">{props.admin.map(item)}</ul>
          </>
        )}
        <ul className="p-2 text-sm md:hidden">
          {item({ href: "/profile", label: "My profile" })}
          <li>
            <form action={props.logout}>
              <button className="w-full rounded px-3 py-2.5 text-left hover:bg-white/10">Sign out</button>
            </form>
          </li>
        </ul>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 md:static md:px-6 md:py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <button className="rounded-md p-2 text-slate-700 hover:bg-slate-100 md:hidden" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className="truncate font-semibold text-slate-800 md:hidden">Shift Roster</div>
            <div className="hidden text-sm text-slate-500 md:block">{props.user.department}</div>
          </div>
          <div className="flex items-center gap-2 text-sm md:gap-4">
            <Link href="/notifications" className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label={`Notifications (${props.unread} unread)`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
              {props.unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-4 text-white">{props.unread > 99 ? "99+" : props.unread}</span>}
            </Link>
            <Link href="/profile" className="hidden text-right leading-tight hover:underline md:block">
              <div className="font-medium">{props.user.name}</div>
              <div className="text-xs text-slate-500">{props.user.subtitle}</div>
            </Link>
            <form action={props.logout} className="hidden md:block"><button className="btn-secondary btn-sm">Sign out</button></form>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-3 sm:p-4 md:p-6">{props.children}</main>
      </div>
    </div>
  );
}
