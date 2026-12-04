/* UI for the GitHub Pages demo. Hash-routed, renders with template strings. */
"use strict";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Lucide icons (same set as the production app), inlined so the demo has no dependencies.
const ICON_PATHS = {"dashboard":"<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\"/><rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\"/>","roster":"<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/><path d=\"M8 14h.01\"/><path d=\"M12 14h.01\"/><path d=\"M16 14h.01\"/><path d=\"M8 18h.01\"/><path d=\"M12 18h.01\"/><path d=\"M16 18h.01\"/>","leave":"<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\"/>","availability":"<path d=\"M4.2 4.2A2 2 0 0 0 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 1.82-1.18\"/><path d=\"M21 15.5V6a2 2 0 0 0-2-2H9.5\"/><path d=\"M16 2v4\"/><path d=\"M3 10h7\"/><path d=\"M21 10h-5.5\"/><path d=\"m2 2 20 20\"/>","replacements":"<path d=\"M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16\"/><path d=\"M16 16h5v5\"/>","approvals":"<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\"/><path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\"/><path d=\"m9 14 2 2 4-4\"/>","reports":"<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/><path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/><path d=\"M8 13h2\"/><path d=\"M14 13h2\"/><path d=\"M8 17h2\"/><path d=\"M14 17h2\"/>","notifications":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","employees":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>","settings":"<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","audit":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/><path d=\"M12 7v5l4 2\"/>","menu":"<path d=\"M4 12h16\"/><path d=\"M4 18h16\"/><path d=\"M4 6h16\"/>","x":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","chevronFirst":"<path d=\"m17 18-6-6 6-6\"/><path d=\"M7 6v12\"/>","languages":"<path d=\"m5 8 6 6\"/><path d=\"m4 14 6-6 2-3\"/><path d=\"M2 5h12\"/><path d=\"M7 2h1\"/><path d=\"m22 22-5-10-5 10\"/><path d=\"M14 18h6\"/>","eye":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","logout":"<path d=\"m16 17 5-5-5-5\"/><path d=\"M21 12H9\"/><path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/>","user":"<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\"/><circle cx=\"12\" cy=\"7\" r=\"4\"/>","checkCheck":"<path d=\"M18 6 7 17l-5-5\"/><path d=\"m22 10-7.5 7.5L13 16\"/>","posting":"<path d=\"M12 12h.01\"/><path d=\"M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2\"/><path d=\"M22 13a18.15 18.15 0 0 1-20 0\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>","rotate":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"/><path d=\"M3 3v5h5\"/>"};
const icon = (k, cls = "size-4") => `<svg class="${cls} shrink-0" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[k] || ""}</svg>`;
const LOGO_FULL = "logo-full.png", LOGO_ICON = "logo-icon.png";

// English / Hindi labels for the navigation and chrome (as in the production app).
const HI = { Main: "मुख्य", "Shift duty & days": "शिफ्ट ड्यूटी व दिवस", "Shift duty & days in shift": "शिफ्ट ड्यूटी एवं शिफ्ट दिवस", "Roster & Leave": "रोस्टर एवं अवकाश", Approvals: "अनुमोदन", Administration: "प्रशासन", Dashboard: "डैशबोर्ड", "Shift roster": "शिफ्ट रोस्टर", "My leave": "मेरा अवकाश", "My availability": "मेरी उपलब्धता", Replacements: "प्रतिस्थापन", Reports: "रिपोर्ट", Notifications: "सूचनाएँ", "Employees & eligibility": "कर्मचारी एवं पात्रता", "Rules & settings": "नियम एवं सेटिंग्स", "Shift teams & rotation": "शिफ्ट टीम एवं रोटेशन", "Audit trail": "लेखा परीक्षा लॉग", "Regional Shift Roster": "क्षेत्रीय शिफ्ट रोस्टर", "Sign out": "साइन आउट", "Acting as": "इस रूप में", "Mark all read": "सभी पढ़े गए", "View all": "सभी देखें", "No notifications.": "कोई सूचना नहीं।", "Reset demo data": "डेमो डेटा रीसेट करें", Language: "भाषा" };
const ui = { lang: localStorage.getItem("srm_lang") === "hi" ? "hi" : "en", collapsed: localStorage.getItem("srm_sidebar_collapse") !== "0", drawer: false, bell: false, userMenu: false };
const t = (k) => (ui.lang === "hi" ? HI[k] || k : k);

const TONE = { APPROVED: "green", ACTIVE: "green", PENDING: "amber", PENDING_APPROVAL: "amber", REJECTED: "red", EXHAUSTED: "red", CANCELLED: "slate", WITHDRAWN: "slate", REPLACED: "purple" };
const TONES = { green: "bg-emerald-50 text-emerald-700 border-emerald-200", red: "bg-red-50 text-red-700 border-red-200", amber: "bg-amber-50 text-amber-700 border-amber-200", blue: "bg-blue-50 text-blue-700 border-blue-200", slate: "bg-slate-100 text-slate-700 border-slate-300", purple: "bg-violet-50 text-violet-700 border-violet-200" };
const badge = (s, tone) => `<span class="inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold ${TONES[tone || TONE[s] || "slate"]}">${esc(String(s).replace(/_/g, " "))}</span>`;
const catLabel = (c) => (c === "IN_CHARGE" ? "Shift In-charge" : "Working level");
const empty = (txt) => `<p class="py-10 text-center text-sm text-muted-foreground">${esc(txt)}</p>`;
const PAGE_ICON = [["/admin/employees", "employees", "bg-violet-50 text-violet-600"], ["/admin/rotation", "rotate", "bg-cyan-50 text-cyan-600"], ["/admin/settings", "settings", "bg-slate-100 text-slate-600"], ["/admin/audit", "audit", "bg-slate-100 text-slate-600"], ["/shift-duty", "posting", "bg-indigo-50 text-indigo-600"], ["/roster", "roster", "bg-blue-50 text-blue-600"], ["/leave", "leave", "bg-emerald-50 text-emerald-600"], ["/availability", "availability", "bg-amber-50 text-amber-600"], ["/replacement", "replacements", "bg-orange-50 text-orange-600"], ["/approvals", "approvals", "bg-violet-50 text-violet-600"], ["/reports", "reports", "bg-emerald-50 text-emerald-600"], ["/notifications", "notifications", "bg-blue-50 text-blue-600"], ["/", "dashboard", "bg-blue-50 text-blue-600"]];
const header = (title, sub = "", actions = "") => {
  const { path } = route();
  const [, ic, tone] = PAGE_ICON.find(([p]) => (p === "/" ? path === "/" : path.startsWith(p))) || PAGE_ICON[PAGE_ICON.length - 1];
  return `<div class="mb-5 flex flex-wrap items-center justify-between gap-3"><div class="flex min-w-0 items-center gap-3"><div class="flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}">${icon(ic, "size-5")}</div><div class="min-w-0"><h1 class="page-title leading-tight">${esc(t(title))}</h1>${sub ? `<p class="muted">${esc(sub)}</p>` : ""}</div></div><div class="flex flex-wrap items-center gap-2">${actions}</div></div>`;
};
const STAT_BG = { "text-green-700": "bg-emerald-50", "text-red-600": "bg-red-50", "text-amber-600": "bg-amber-50", "text-blue-700": "bg-blue-50", "text-purple-700": "bg-violet-50" };
const stat = (label, v, tone = "text-foreground", href = "") => `<a ${href ? `href="${href}"` : ""} class="block"><div class="h-full rounded-xl border border-border p-4 ${STAT_BG[tone] || "bg-muted/30"} ${href ? "transition-shadow hover:shadow-md" : ""}"><p class="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">${esc(label)}</p><p class="text-2xl font-black tabular-nums ${tone}">${v}</p></div></a>`;
const opt = (v, l, sel) => `<option value="${esc(v)}" ${sel ? "selected" : ""}>${esc(l)}</option>`;
const COLORS = ["bg-amber-100 text-amber-900", "bg-sky-100 text-sky-900", "bg-indigo-200 text-indigo-900"];

let flash = null;
const me = () => emp(S.currentUserId);

function route() {
  const [path, qs] = (location.hash.slice(1) || "/").split("?");
  return { path, q: Object.fromEntries(new URLSearchParams(qs || "")) };
}

function render() {
  const root = document.getElementById("root");
  document.body.classList.remove("demo1", "sidebar-collapse");
  if (!S.currentUserId || !me()) { root.innerHTML = loginView(); return; }
  const { path, q } = route();
  const u = me();
  let body;
  try {
    if (path === "/") body = dashboard(u);
    else if (path === "/roster") body = rosterView(u, q);
    else if (path === "/leave") body = leaveView(u);
    else if (path === "/availability") body = availabilityView(u);
    else if (path === "/replacements") body = replacementsView(u, q);
    else if (path.startsWith("/replacement/")) body = replacementDetail(u, path.split("/")[2]);
    else if (path === "/approvals") body = approvalsView(u);
    else if (path === "/shift-duty") body = shiftDutyView(u, q);
    else if (path === "/notifications") body = notificationsView(u);
    else if (path === "/reports" && hasRole(u, "HOD", "SHIFT_INCHARGE")) body = reportsView(q);
    else if (path === "/admin/employees" && hasRole(u, "ADMIN")) body = employeesView();
    else if (path === "/admin/settings" && hasRole(u, "ADMIN")) body = settingsView();
    else if (path === "/admin/rotation" && hasRole(u, "ADMIN")) body = rotationView();
    else if (path === "/admin/audit" && hasRole(u, "ADMIN")) body = auditView(q);
    else body = header("Not found or not authorised") + `<a class="link" href="#/">Back to dashboard</a>`;
  } catch (e) { console.error(e); body = `<div class="card text-red-700">Error: ${esc(e.message)}</div>`; }
  ui.drawer = ui.bell = ui.userMenu = false;
  root.innerHTML = shell(u, body);
  document.body.classList.add("demo1");
  document.body.classList.toggle("sidebar-collapse", ui.collapsed);
  setTimeout(() => document.body.classList.add("layout-initialized"), 300);
  document.body.style.overflow = "";
  window.scrollTo(0, 0);
  const f = flash; flash = null;
  if (f) toast(f.msg, !!f.error);
}

/** Top-right toast, like the production app's notifications. */
function toast(msg, error) {
  let box = document.getElementById("toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; box.className = "fixed right-3 top-3 z-[300] flex w-[min(92vw,380px)] flex-col gap-2"; document.body.appendChild(box); }
  const el = document.createElement("div");
  el.setAttribute("role", "status");
  el.className = `flex items-start gap-2 rounded-lg border px-4 py-3 text-sm shadow-lg transition-opacity duration-300 ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`;
  el.innerHTML = `<span class="mt-0.5 font-bold">${error ? "!" : "✓"}</span><span class="flex-1">${esc(msg)}</span><button class="opacity-60 hover:opacity-100" aria-label="Dismiss">${icon("x", "size-3.5")}</button>`;
  el.querySelector("button").onclick = () => el.remove();
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 300); }, error ? 8000 : 4000);
}

function navSections(u) {
  const unread = S.notifications.filter((n) => n.userId === u.id && !n.read).length;
  const pend = S.leaves.filter((l) => l.approverId === u.id && l.status === "PENDING").length + S.attempts.filter((x) => x.approverId === u.id && x.status === "PENDING").length + S.postings.filter((x) => x.approverId === u.id && x.status === "PENDING").length;
  const secs = [
    ["Main", [["#/", "Dashboard", "dashboard"], ["#/notifications", "Notifications", "notifications", unread]]],
    ["Roster & Leave", [["#/roster", "Shift roster", "roster"], ["#/leave", "My leave", "leave"], ["#/availability", "My availability", "availability"], ["#/replacements", "Replacements", "replacements"], ["#/shift-duty", "Shift duty & days", "posting"]]],
  ];
  const appr = [];
  if (hasRole(u, "HOD") || pend > 0) appr.push(["#/approvals", "Approvals", "approvals", pend]);
  if (hasRole(u, "HOD", "SHIFT_INCHARGE")) appr.push(["#/reports", "Reports", "reports"]);
  if (appr.length) secs.push(["Approvals", appr]);
  if (u.roles.includes("ADMIN")) secs.push(["Administration", [["#/admin/employees", "Employees & eligibility", "employees"], ["#/admin/rotation", "Shift teams & rotation", "rotate"], ["#/admin/settings", "Rules & settings", "settings"], ["#/admin/audit", "Audit trail", "audit"]]]);
  return secs;
}

function activeItem(secs) {
  const { path } = route();
  let best = null;
  for (const [h, items] of secs) for (const it of items) {
    const hp = it[0].slice(1) || "/";
    const hit = hp === "/" ? path === "/" : path === hp || path.startsWith(hp.replace(/s$/, "") + "/");
    if (hit && (!best || hp.length > best.it[0].length - 1)) best = { it, h };
  }
  return best;
}

function sidebarMenu(secs) {
  const act = activeItem(secs);
  return `<nav class="flex grow flex-col overflow-y-auto px-3 py-3 lg:max-h-[calc(100vh-7.5rem)]">${secs.map(([h, items]) => `<div class="space-y-px"><div data-slot="menu-label" class="px-2 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500 first:pt-1">${esc(t(h))}</div>${items.map(([href, label, ic, c]) => {
    const on = act && act.it[0] === href;
    return `<a href="${href}" data-slot="menu-item" title="${esc(t(label))}" ${on ? 'aria-current="page"' : ""} class="relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors lg:h-8 ${on ? "bg-primary/8 font-semibold text-primary" : "text-slate-600 hover:bg-blue-100 hover:text-slate-900"}">${icon(ic)}<span data-slot="menu-title" class="truncate">${esc(t(label))}</span>${c ? `<span data-slot="badge" class="ms-auto rounded-full bg-amber-400 px-1.5 text-[10px] font-bold leading-4 text-slate-900">${c}</span><span data-slot="menu-dot" class="absolute start-8 top-1 hidden size-2 rounded-full bg-amber-500"></span>` : ""}</a>`;
  }).join("")}</div>`).join("")}</nav>`;
}

const langSwitch = (always) => `<div class="${always ? "inline-flex" : "hidden sm:inline-flex"} items-center gap-1 rounded-lg border border-border bg-background p-0.5" title="Language">${icon("languages", "mx-1 size-3.5 text-muted-foreground")}${[["en", "EN"], ["hi", "हिं"]].map(([c, l]) => `<button type="button" data-act="lang" data-lang="${c}" aria-pressed="${ui.lang === c}" class="rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${ui.lang === c ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}">${l}</button>`).join("")}</div>`;

function shell(u, content) {
  const secs = navSections(u);
  const act = activeItem(secs);
  const title = act ? t(act.it[1]) : t("Regional Shift Roster");
  const sub = act ? t(act.h) : "WRLDC";
  const unread = S.notifications.filter((n) => n.userId === u.id && !n.read).length;
  const notes = S.notifications.filter((n) => n.userId === u.id).sort((a, b) => b.at - a.at).slice(0, 12);
  const roleLabel = u.roles.filter((r) => r !== "EMPLOYEE").map((r) => (r === "HOD" ? "HoD" : r === "SHIFT_INCHARGE" ? "Shift In-charge" : "Admin")).join(", ") || "Employee";
  const initials = u.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const userSelect = (cls) => `<select data-act="switch" class="input ${cls}" aria-label="Acting as">${S.employees.map((e) => opt(e.id, `${e.name} — ${e.roles.filter((r) => r !== "EMPLOYEE").join(", ").replace(/_/g, " ") || "Employee"}`, e.id === u.id)).join("")}</select>`;
  const ago = (at) => { const s = (Date.now() - at) / 1000; return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`; };
  return `
  <aside class="sidebar fixed inset-y-0 start-0 z-50 hidden shrink-0 flex-col items-stretch border-e border-blue-100 bg-blue-50 lg:flex" aria-label="Main navigation">
    <div class="sidebar-header relative flex shrink-0 items-center justify-between px-5">
      <a href="#/" class="flex items-center gap-2 overflow-hidden"><img src="${LOGO_FULL}" alt="Grid India" class="default-logo h-9 w-auto max-w-none object-contain"><img src="${LOGO_ICON}" alt="Grid India" class="small-logo h-9 w-auto max-w-none object-contain"></a>
      <button type="button" data-act="collapse" aria-label="Collapse or expand sidebar" class="absolute start-full top-1/2 inline-flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md border border-input bg-background text-muted-foreground shadow-xs hover:text-foreground ${ui.collapsed ? "rotate-180" : ""}">${icon("chevronFirst")}</button>
    </div>
    <div class="overflow-hidden"><div class="w-(--sidebar-default-width)">${sidebarMenu(secs)}</div></div>
    <div class="mt-auto overflow-hidden whitespace-nowrap border-t border-blue-100 px-5 py-3 text-[10px] text-slate-500" data-slot="menu-title">Browser-only demo · <button data-act="reset" class="underline">${t("Reset demo data")}</button></div>
  </aside>
  <div class="wrapper flex min-h-screen min-w-0 max-w-full grow flex-col">
    <header class="header fixed end-0 start-0 top-0 z-40 flex shrink-0 flex-col border-b border-border bg-background">
      <div class="h-[3px] w-full shrink-0" style="background:linear-gradient(90deg,transparent 0%,#3b82f6 15%,#06b6d4 50%,#3b82f6 85%,transparent 100%)"></div>
      <div class="flex flex-1 items-center justify-between gap-2 px-3 sm:px-4 lg:gap-4 lg:px-6">
        <div class="flex min-w-0 items-center gap-1.5 lg:hidden">
          <a href="#/" class="shrink-0"><img src="${LOGO_ICON}" alt="Grid India" class="h-8 w-auto object-contain"></a>
          <button data-act="openMenu" class="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Open menu">${icon("menu", "size-5")}</button>
          <span class="truncate text-sm font-semibold">${esc(title)}</span>
        </div>
        <div class="hidden min-w-0 items-center gap-3 lg:flex"><div class="h-5 w-[3px] rounded-full bg-primary/70"></div><div class="flex min-w-0 flex-col gap-0.5 leading-none"><span class="truncate text-sm font-semibold">${esc(title)}</span><span class="truncate text-[10px] tracking-wide text-muted-foreground">${esc(sub)} · ${esc(dept(u.departmentId).name)}</span></div></div>
        <div class="flex items-center gap-1.5 sm:gap-2 lg:gap-3">
          ${langSwitch(false)}
          <div class="hidden h-8 items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 pl-2 pr-1 text-amber-900 md:flex" title="Demo: switch user instead of signing in">${icon("eye", "size-3.5 text-amber-700")}<span class="whitespace-nowrap text-[11px] font-medium">${t("Acting as")}</span>${userSelect("!h-6 !w-56 !px-1 !text-[11px] !shadow-none")}</div>
          <div class="hidden h-5 w-px bg-border lg:block"></div>
          <div class="relative">
            <button type="button" data-act="bell" class="relative inline-flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" aria-label="Notifications (${unread} unread)">${icon("notifications", "size-[18px]")}${unread ? `<span class="absolute -end-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-background">${unread > 99 ? "99+" : unread}</span>` : ""}</button>
            <div id="bellPop" class="fixed inset-x-2 top-[64px] z-50 hidden overflow-hidden rounded-xl border border-border bg-popover shadow-lg sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-96">
              <div class="flex items-center justify-between border-b border-border px-4 py-2.5"><div class="flex items-center gap-2"><span class="text-sm font-semibold">${t("Notifications")}</span>${unread ? `<span class="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary">${unread} new</span>` : ""}</div>${unread ? `<button data-act="readAll" class="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline">${icon("checkCheck", "size-3.5")} ${t("Mark all read")}</button>` : ""}</div>
              <div class="max-h-[60vh] divide-y divide-border overflow-y-auto">${notes.length ? notes.map((n) => `<a href="${n.link || "#/notifications"}" data-act="readOne" data-id="${n.id}" class="flex w-full gap-3 px-4 py-3 text-start transition-colors hover:bg-accent ${n.read ? "" : "bg-blue-50/60"}"><span class="mt-1.5 size-2 shrink-0 rounded-full ${n.read ? "" : "bg-primary"}"></span><span class="min-w-0 flex-1"><span class="flex items-start justify-between gap-2"><span class="text-[13px] font-medium leading-snug">${esc(n.title)}</span><span class="shrink-0 text-[10px] text-muted-foreground">${ago(n.at)}</span></span><span class="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">${esc(n.body)}</span></span></a>`).join("") : `<div class="px-4 py-8 text-center text-xs text-muted-foreground">${t("No notifications.")}</div>`}</div>
              <a href="#/notifications" class="block border-t border-border px-4 py-2.5 text-center text-xs font-medium text-primary hover:bg-accent">${t("View all")}</a>
            </div>
          </div>
          <div class="relative">
            <button data-act="userMenu" class="group flex items-center gap-2 rounded-full" aria-label="Account menu"><div class="me-0.5 hidden flex-col items-end gap-0.5 leading-none xl:flex"><span class="text-xs font-semibold">${esc(u.name.split(" ")[0])}</span><span class="text-[10px] text-muted-foreground">${esc(roleLabel)}</span></div><div class="flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-primary/20 bg-primary/10 transition-colors group-hover:border-primary/40"><span class="text-xs font-bold leading-none text-primary">${esc(initials)}</span></div></button>
            <div id="userPop" class="absolute end-0 top-full z-50 mt-2 hidden w-60 overflow-hidden rounded-xl border border-border bg-background shadow-lg">
              <div class="border-b border-border px-4 py-3"><p class="text-sm font-semibold">${esc(u.name)}</p><p class="truncate text-xs text-muted-foreground">${esc(u.email)}</p><p class="truncate text-xs text-muted-foreground">${esc(u.designation)}</p><span class="mt-1.5 inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">${esc(roleLabel)}</span></div>
              ${u.roles.includes("ADMIN") ? `<div class="py-1"><a href="#/admin/settings" class="flex items-center gap-2 px-4 py-2 text-sm hover:bg-accent">${icon("settings", "size-4 text-muted-foreground")} ${t("Rules & settings")}</a><a href="#/admin/audit" class="flex items-center gap-2 px-4 py-2 text-sm hover:bg-accent">${icon("audit", "size-4 text-muted-foreground")} ${t("Audit trail")}</a></div>` : ""}
              <div class="border-t border-border py-1"><button data-act="logout" class="flex w-full items-center gap-2 px-4 py-2 text-sm text-destructive hover:bg-destructive/10">${icon("logout")} ${t("Sign out")}</button></div>
            </div>
          </div>
        </div>
      </div>
    </header>
    <main class="min-w-0 grow px-3 pb-8 pt-4 sm:px-4 lg:px-6 lg:pt-5">${content}</main>
    <footer class="no-print border-t border-border"><div class="flex flex-col items-center justify-between gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:text-sm lg:px-6"><div class="flex items-center gap-1.5"><span>${new Date().getFullYear()} &copy;</span><span class="font-medium text-secondary-foreground">Grid India</span><span class="mx-1 opacity-40">·</span><span>WRLDC ${t("Regional Shift Roster")}</span></div><span>Interactive demo — data stays in this browser</span></div></footer>
  </div>
  <div data-act="closeMenu" class="menu-backdrop fixed inset-0 z-40 hidden bg-black/50 lg:hidden"></div>
  <div id="sidenav" class="fixed inset-y-0 start-0 z-50 flex w-[280px] max-w-[85vw] -translate-x-full flex-col overflow-y-auto border-e border-border bg-background transition-transform duration-200 lg:hidden">
    <div class="flex items-center justify-between border-b border-border px-5 py-4"><img src="${LOGO_FULL}" alt="Grid India" class="h-8 w-auto object-contain"><button data-act="closeMenu" class="rounded-md p-1.5 text-muted-foreground hover:bg-accent" aria-label="Close menu">${icon("x", "size-5")}</button></div>
    <div class="border-b border-border px-4 py-3"><div class="mb-1 text-xs text-muted-foreground">${t("Acting as")} (demo)</div>${userSelect("")}</div>
    ${sidebarMenu(secs)}
    <div class="mt-auto flex items-center justify-between gap-2 border-t border-border px-5 py-3 text-xs text-muted-foreground">${t("Language")} ${langSwitch(true)}</div>
    <div class="border-t border-border p-3"><button data-act="reset" class="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-accent">${icon("rotate")} ${t("Reset demo data")}</button><button data-act="logout" class="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10">${icon("logout")} ${t("Sign out")}</button></div>
  </div>`;
}

function loginView() {
  const pick = [["e1", "Administrator"], ["e2", "HoD — System Operation"], ["e3", "HoD — Market Operation"], ["e7", "Shift In-charge (Team A)"], ["e8", "Employee — shift engineer"]];
  const year = new Date().getFullYear();
  return `<div class="flex min-h-screen items-center justify-center p-4 lg:p-8" style="background:#eef2f7">
  <div class="flex w-full max-w-[900px] overflow-hidden rounded-2xl" style="box-shadow:0 20px 60px rgba(0,0,0,.14),0 0 0 1px rgba(0,0,0,.07)">
    <div class="relative hidden w-[400px] shrink-0 flex-col overflow-hidden lg:flex" style="background:#0B2A5B">
      <div class="h-[3px] w-full shrink-0" style="background:#E8821C"></div>
      <div class="relative z-10 flex h-full flex-col px-10 py-10">
        <div class="mt-4 flex flex-col items-center gap-6 text-center">
          <div class="relative"><div class="flex size-32 items-center justify-center rounded-full" style="background:rgba(255,255,255,.06);border:1.5px solid rgba(255,255,255,.14)"><img src="${LOGO_ICON}" alt="Grid India" width="108" height="108" class="object-contain"></div><span class="absolute right-1 top-1 size-3 rounded-full border-2 border-[#0B2A5B]" style="background:#E8821C"></span></div>
          <div class="space-y-1"><h1 class="text-[26px] font-bold uppercase leading-none tracking-tight text-white">GRID-INDIA</h1><p class="text-[10px] font-semibold uppercase tracking-[0.18em]" style="color:rgba(255,255,255,.45)">Grid Controller Of India Limited</p></div>
          <div class="flex w-full items-center gap-3 px-4"><div class="h-px flex-1" style="background:rgba(255,255,255,.1)"></div><div class="flex gap-1"><span class="size-1 rounded-full" style="background:#E8821C"></span><span class="size-1 rounded-full" style="background:rgba(232,130,28,.4)"></span><span class="size-1 rounded-full" style="background:rgba(232,130,28,.15)"></span></div><div class="h-px flex-1" style="background:rgba(255,255,255,.1)"></div></div>
          <p class="max-w-[240px] text-center text-[12px] leading-relaxed" style="color:rgba(255,255,255,.55)">WRLDC regional shift roster — leave, rotation and automated shift replacement</p>
        </div>
        <div class="mt-auto pt-8"><p class="mb-3 text-center text-[9px] font-semibold uppercase tracking-[0.18em]" style="color:rgba(255,255,255,.25)">Shift cycle</p><div class="flex flex-wrap justify-center gap-1.5">${["M 08:30", "E 14:30", "N 20:30", "OFF"].map((r) => `<span class="rounded px-2 py-[3px] font-mono text-[9px] font-semibold" style="background:rgba(255,255,255,.05);color:rgba(255,255,255,.45);border:1px solid rgba(255,255,255,.09)">${r}</span>`).join("")}</div><p class="mt-6 text-center text-[9px] tracking-wide" style="color:rgba(255,255,255,.22)">© ${year} Grid India · Ministry of Power, Govt. of India</p></div>
      </div>
    </div>
    <div class="flex min-w-0 flex-1 flex-col justify-center bg-white"><div class="mx-auto w-full max-w-[380px] px-6 py-10 sm:px-8">
      <div class="mb-8 flex items-center gap-3 lg:hidden"><img src="${LOGO_ICON}" alt="Grid India" width="44" height="44" class="object-contain"><div><div class="text-sm font-bold">Grid India · WRLDC</div><div class="text-[10px] text-muted-foreground">Regional Shift Roster</div></div></div>
      <div class="mb-6"><h2 class="text-2xl font-bold tracking-tight">Sign in</h2><p class="mt-1.5 text-sm text-muted-foreground">Interactive demo — choose a demo user</p></div>
      <div class="space-y-2">${pick.map(([id, l]) => `<button data-act="login" data-id="${id}" class="btn-secondary h-11 w-full justify-between"><span>${esc(l)}</span><span class="text-xs text-muted-foreground">${esc(emp(id).name)}</span></button>`).join("")}</div>
      <p class="mt-4 text-xs leading-relaxed text-muted-foreground">You can switch user at any time from the top bar — e.g. raise a request as an employee, then approve it as the HoD. This demo runs entirely in your browser; the production app (Next.js + PostgreSQL) is in the repository.</p>
      <p class="mt-8 text-center text-xs text-muted-foreground">© ${year} Grid India · WRLDC Shift Roster</p>
    </div></div>
  </div></div>`;
}

// ---------- dashboard ----------
function dashboard(u) {
  const today = T.todayStr(); const now = Date.now(); const iv = T.dayRange(today, today);
  const active = S.employees.filter((e) => e.active);
  const onLeave = S.leaves.filter((l) => l.status === "APPROVED" && l.startDate <= today && l.endDate >= today);
  const away = new Set([...onLeave.map((l) => l.employeeId), ...S.unavail.filter((x) => T.overlaps(x.s, x.e, iv.s, iv.e)).map((x) => x.employeeId)]);
  const pending = S.leaves.filter((l) => l.status === "PENDING").length + S.attempts.filter((t) => t.status === "PENDING").length;
  const approved = S.requests.filter((r) => r.status === "APPROVED").length;
  const exhausted = S.requests.filter((r) => r.status === "EXHAUSTED" && S.assignments.find((a) => a.id === r.assignmentId).e > now);
  const ref = T.dayRange(S.settings.referenceStartDate, S.settings.referenceStartDate).s;
  const duties = S.assignments.filter((a) => a.isReplacement && a.status === "ACTIVE" && a.s >= ref && a.e <= now);
  const dc = S.depts.map((d) => ({ name: d.name, n: duties.filter((a) => emp(a.employeeId).departmentId === d.id).length }));
  const max = Math.max(1, ...dc.map((d) => d.n));
  const mine = S.assignments.filter((a) => a.employeeId === u.id && a.status === "ACTIVE" && a.e > now && a.s < now + 7 * DAY).sort((a, b) => a.s - b.s);
  const shortages = coverage(today, T.add(today, 6)).filter((c) => c.shortWorking || c.shortInCharge);
  const open = S.requests.filter((r) => r.status === "PENDING_APPROVAL");
  const myPend = S.leaves.filter((l) => l.approverId === u.id && l.status === "PENDING").length + S.attempts.filter((t) => t.approverId === u.id && t.status === "PENDING").length;
  const ops = hasRole(u, "SHIFT_INCHARGE", "HOD");
  return header("Shift Management Dashboard", `${T.fmtDate(today)} · Replacement history counted from ${T.fmtDate(S.settings.referenceStartDate)}`) +
    `<div class="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">${stat("Total employees", active.length)}${stat("Employees available", active.length - away.size, "text-green-700")}${stat("On leave today", onLeave.length, "text-amber-600")}${stat("Pending approvals", pending, "text-blue-700", "#/approvals")}${stat("Replacements approved", approved, "text-purple-700", "#/replacements?status=APPROVED")}${stat("Unfilled shifts", exhausted.length, exhausted.length ? "text-red-600" : "text-slate-800", "#/replacements?status=EXHAUSTED")}</div>` +
    (myPend ? `<div class="mb-6 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm">You have <b>${myPend}</b> item(s) awaiting your approval. <a class="link" href="#/approvals">Review now →</a></div>` : "") +
    `<div class="grid gap-4 lg:grid-cols-2">
      <div class="card"><div class="card-title">My upcoming shifts (7 days)</div>${mine.length ? `<table class="tbl"><tbody>${mine.map((a) => `<tr><td>${T.fmtDate(a.date)}</td><td>${esc(shiftType(a.shiftTypeId).name)}</td><td>${catLabel(a.category)}</td><td>${a.isReplacement ? badge("Replacement", "purple") : ""}</td></tr>`).join("")}</tbody></table>` : empty("No shifts in the next 7 days.")}</div>
      <div class="card"><div class="card-title">Department-wise replacement duties (completed)</div><div class="space-y-2">${dc.map((d) => `<div class="flex items-center gap-2 text-sm"><div class="w-28 shrink-0 truncate sm:w-44">${esc(d.name)}</div><div class="h-4 flex-1 rounded bg-slate-100"><div class="h-4 rounded bg-brand-600" style="width:${(d.n / max) * 100}%"></div></div><div class="w-8 text-right font-medium">${d.n}</div></div>`).join("")}</div></div>
      ${ops ? `<div class="card"><div class="card-title">Staffing shortages — next 7 days</div>${shortages.length ? `<table class="tbl"><thead><tr><th>Date</th><th>Shift</th><th>In-charge</th><th>Working</th></tr></thead><tbody>${shortages.slice(0, 15).map((c) => `<tr><td><a class="link" href="#/roster?view=day&date=${c.date}">${T.fmtDate(c.date)}</a></td><td>${esc(c.shift.name)}</td><td class="${c.shortInCharge ? "font-semibold text-red-600" : ""}">${c.inCharge}/${c.shift.requiredInCharge}</td><td class="${c.shortWorking ? "font-semibold text-red-600" : ""}">${c.working}/${c.shift.requiredWorking}</td></tr>`).join("")}</tbody></table>` : empty("All shifts fully staffed.")}</div>
      <div class="card"><div class="card-title">Replacements in progress</div>${open.length ? `<table class="tbl"><thead><tr><th>Shift</th><th>Original</th><th>Proposed</th><th>With</th></tr></thead><tbody>${open.map((r) => { const a = S.assignments.find((x) => x.id === r.assignmentId); const t = S.attempts.find((x) => x.requestId === r.id && x.status === "PENDING"); return `<tr><td><a class="link" href="#/replacement/${r.id}">${T.fmtDate(a.date)} ${shiftType(a.shiftTypeId).code}</a></td><td>${esc(emp(a.employeeId).name)}</td><td>${t ? esc(emp(t.candidateId).name) : "—"}</td><td>${t ? esc(emp(t.approverId).name) : "—"}</td></tr>`; }).join("")}</tbody></table>` : empty("No open replacement requests.")}</div>` : ""}
    </div>`;
}

// ---------- roster ----------
function rosterView(u, q) {
  const view = ["day", "week", "month"].includes(q.view) ? q.view : "week";
  const anchor = q.date || T.todayStr();
  let from, to, prev, next;
  if (view === "day") { from = to = anchor; prev = T.add(anchor, -1); next = T.add(anchor, 1); }
  else if (view === "week") { from = T.add(anchor, -((T.dow(anchor) + 6) % 7)); to = T.add(from, 6); prev = T.add(from, -7); next = T.add(from, 7); }
  else { from = anchor.slice(0, 8) + "01"; const d = new Date(from + "T00:00:00Z"); to = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10); prev = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1)).toISOString().slice(0, 10); next = T.add(to, 1); }
  const qs = (o) => "#/roster?" + new URLSearchParams(Object.fromEntries(Object.entries({ view, date: anchor, dept: q.dept, mine: q.mine, ...o }).filter(([, v]) => v)));
  const list = S.assignments.filter((a) => a.date >= from && a.date <= to && ["ACTIVE", "REPLACED"].includes(a.status) && (!q.mine || a.employeeId === u.id) && (!q.dept || emp(a.employeeId).departmentId === q.dept)).sort((a, b) => a.s - b.s || (a.category === "IN_CHARGE" ? -1 : 1));
  const color = (id) => COLORS[S.shiftTypes.findIndex((s) => s.id === id) % COLORS.length];
  const title = view === "day" ? T.fmtDate(from) : view === "month" ? new Date(from + "T00:00:00Z").toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }) : `${T.fmtDate(from)} – ${T.fmtDate(to)}`;
  let html = header("Shift roster", title, `<button class="btn-secondary" data-act="csv" data-report="roster" data-from="${from}" data-to="${to}">Excel (CSV)</button><button class="btn-secondary" onclick="window.print()">Print / PDF</button>`) +
    `<div class="no-print mb-4 flex flex-wrap items-end gap-2"><div class="flex overflow-hidden rounded-md border border-slate-300 bg-white text-sm">${["day", "week", "month"].map((v) => `<a href="${qs({ view: v })}" class="px-3 py-2 capitalize sm:py-1.5 ${v === view ? "bg-brand-600 text-white" : "hover:bg-slate-50"}">${v}</a>`).join("")}</div>
     <div class="flex gap-1"><a class="btn-secondary" href="${qs({ date: prev })}" aria-label="Previous">‹</a><a class="btn-secondary" href="${qs({ date: T.todayStr() })}">Today</a><a class="btn-secondary" href="${qs({ date: next })}" aria-label="Next">›</a></div>
     <select class="input w-56" data-act="nav" data-base="${esc(qs({ dept: "" }))}" data-param="dept"><option value="">All departments</option>${S.depts.map((d) => opt(d.id, d.name, q.dept === d.id)).join("")}</select>
     <a class="btn-secondary" href="${qs({ mine: q.mine ? "" : "1" })}">${q.mine ? "Show everyone" : "Only my shifts"}</a></div>
     <div class="mb-3 flex flex-wrap gap-3 text-xs text-slate-600">${S.shiftTypes.map((s) => `<span class="rounded px-1.5 py-0.5 ${color(s.id)}">${s.code} = ${esc(s.name)} ${s.startTime}–${s.endTime}</span>`).join("")}<span>Rotation: ${S.rotation.pattern.join(" ")} (${S.rotation.teams.length} teams)${hasRole(u, "ADMIN") ? ` · <a class="link" href="#/admin/rotation">Generate / edit rotation</a>` : ""}</span><span><b>Bold</b> = Shift In-charge</span><span class="rounded bg-purple-100 px-1.5 text-purple-800">◆ replacement duty</span><span class="line-through">struck</span> = original (replaced)</div>`;
  if (view === "day") {
    const canEdit = hasRole(u, "SHIFT_INCHARGE");
    html += S.shiftTypes.map((st) => {
      const here = list.filter((a) => a.shiftTypeId === st.id); const act = here.filter((a) => a.status === "ACTIVE");
      const ic = act.filter((a) => a.category === "IN_CHARGE").length, w = act.filter((a) => a.category === "WORKING").length;
      return `<div class="card mb-4"><div class="mb-2 flex flex-wrap justify-between gap-1"><div class="font-semibold"><span class="mr-2 rounded px-1.5 ${color(st.id)}">${st.code}</span>${esc(st.name)} shift · ${st.startTime}–${st.endTime}</div><div class="text-sm">In-charge <b class="${ic < st.requiredInCharge ? "text-red-600" : "text-green-700"}">${ic}/${st.requiredInCharge}</b> · Working <b class="${w < st.requiredWorking ? "text-red-600" : "text-green-700"}">${w}/${st.requiredWorking}</b></div></div>
        ${here.length ? `<table class="tbl"><thead><tr><th>Employee</th><th class="hidden sm:table-cell">Dept</th><th class="hidden sm:table-cell">Category</th><th>Status</th><th class="no-print">Actions</th></tr></thead><tbody>${here.map((a) => { const e = emp(a.employeeId); const openReq = S.requests.find((r) => r.assignmentId === a.id && r.status === "PENDING_APPROVAL"); const future = a.status === "ACTIVE" && a.s > Date.now();
          return `<tr class="${a.status === "REPLACED" ? "text-slate-400" : ""}"><td class="${a.status === "REPLACED" ? "line-through" : a.category === "IN_CHARGE" ? "font-semibold" : ""}">${esc(e.name)} <span class="text-xs text-slate-400">${e.empCode}</span>${a.isReplacement ? `<div class="text-xs text-purple-700">◆ replacing ${esc(emp(a.originalEmployeeId).name)}</div>` : ""}${a.overrideReason ? `<div class="text-xs text-amber-700">Override: ${esc(a.overrideReason)}</div>` : ""}</td><td class="hidden sm:table-cell">${dept(e.departmentId).code}</td><td class="hidden sm:table-cell">${catLabel(a.category)}</td><td>${badge(a.status)} ${openReq ? `<a class="link text-xs" href="#/replacement/${openReq.id}">replacement in progress</a>` : ""}</td>
          <td class="no-print">${future && a.employeeId === u.id && !openReq ? `<form data-form="requestReplacement" class="flex gap-1"><input type="hidden" name="assignmentId" value="${a.id}"><input class="input" name="reason" placeholder="Reason" required><button class="btn btn-sm">Request replacement</button></form>` : ""}${future && canEdit ? `<form data-form="cancelAssignment" class="mt-1 flex gap-1"><input type="hidden" name="id" value="${a.id}"><input class="input" name="reason" placeholder="Justification" required><button class="btn-danger btn-sm">Remove</button></form>` : ""}</td></tr>`; }).join("")}</tbody></table>` : empty("Nobody rostered.")}
        ${canEdit ? `<form data-form="addAssignment" class="no-print mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3"><input type="hidden" name="date" value="${from}"><input type="hidden" name="shiftTypeId" value="${st.id}"><div><label class="label">Add employee</label><select name="employeeId" class="input w-56">${S.employees.filter((e) => e.active).map((e) => opt(e.id, `${e.name} (${dept(e.departmentId).code})`)).join("")}</select></div><div><label class="label">As</label><select name="category" class="input w-40"><option value="WORKING">Working level</option><option value="IN_CHARGE">Shift In-charge</option></select></div><div class="flex-1"><label class="label">Override justification (only if conflicts)</label><input class="input" name="overrideReason"></div><button class="btn">Add</button></form>` : ""}</div>`;
    }).join("");
    return html;
  }
  const days = []; for (let d = from; d <= to; d = T.add(d, 1)) days.push(d);
  const people = [...new Set(list.map((a) => a.employeeId))].map(emp).sort((a, b) => dept(a.departmentId).code.localeCompare(dept(b.departmentId).code) || a.name.localeCompare(b.name));
  if (!people.length) return html + `<div class="card">${empty("No assignments in this period.")}</div>`;
  const cov = coverage(from, to); const today = T.todayStr(); const hol = Object.fromEntries(S.holidays.map((h) => [h.date, h.name]));
  html += `<div class="card overflow-x-auto p-0"><table class="min-w-full border-collapse text-xs"><thead><tr><th class="sticky left-0 z-10 border-b border-r border-slate-200 bg-slate-50 px-2 py-1 text-left">Employee</th>${days.map((d) => `<th title="${esc(hol[d] || "")}" class="border-b border-slate-200 px-1 py-1 text-center font-medium ${d === today ? "bg-brand-100" : hol[d] ? "bg-rose-50" : [0, 6].includes(T.dow(d)) ? "bg-slate-100" : "bg-slate-50"}"><a href="#/roster?view=day&date=${d}" class="hover:underline"><div>${T.WEEKDAYS[T.dow(d)].slice(0, 2)}</div><div>${Number(d.slice(8))}</div></a></th>`).join("")}</tr></thead><tbody>` +
    people.map((e) => `<tr class="${e.id === u.id ? "bg-yellow-50" : ""}"><td class="sticky left-0 z-10 whitespace-nowrap border-r border-b border-slate-100 bg-white px-2 py-1">${esc(e.name)} <span class="text-slate-400">${dept(e.departmentId).code}</span></td>${days.map((d) => `<td class="border-b border-slate-100 px-0.5 py-0.5 text-center">${list.filter((a) => a.employeeId === e.id && a.date === d).map((a) => `<div title="${esc(shiftType(a.shiftTypeId).name + " · " + catLabel(a.category) + (a.isReplacement ? " · replacing " + emp(a.originalEmployeeId).name : "") + (a.status === "REPLACED" ? " · REPLACED" : ""))}" class="rounded px-1 ${a.status === "REPLACED" ? "text-slate-400 line-through" : a.isReplacement ? "bg-purple-200 text-purple-900" : color(a.shiftTypeId)} ${a.category === "IN_CHARGE" ? "font-bold" : ""}">${a.isReplacement ? "◆" : ""}${shiftType(a.shiftTypeId).code}</div>`).join("")}</td>`).join("")}</tr>`).join("") +
    S.shiftTypes.map((st) => `<tr class="bg-slate-50"><td class="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 px-2 py-1 font-medium">Coverage ${st.code}</td>${days.map((d) => { const c = cov.find((x) => x.shift.id === st.id && x.date === d); const sh = c.shortWorking + c.shortInCharge; return `<td class="px-0.5 text-center ${sh ? "font-bold text-red-600" : "text-green-700"}">${sh ? "-" + sh : "✓"}</td>`; }).join("")}</tr>`).join("") + `</tbody></table></div>`;
  return html;
}

// ---------- leave / availability ----------
function leaveView(u) {
  const rows = S.leaves.filter((l) => l.employeeId === u.id).sort((a, b) => b.createdAt - a.createdAt); const today = T.todayStr();
  return header("My leave", "Applications are forwarded automatically to your HoD (or their delegate).") +
    `<form data-form="applyLeave" class="card mb-6 grid gap-3 md:grid-cols-5"><div><label class="label">Leave type</label><select class="input" name="leaveType">${LEAVE_TYPES.map((t) => opt(t, t)).join("")}</select></div><div><label class="label">From</label><input class="input" type="date" name="from" min="${today}" required></div><div><label class="label">To</label><input class="input" type="date" name="to" min="${today}" required></div><div class="md:col-span-2"><label class="label">Reason</label><input class="input" name="reason" required></div><div class="flex items-center gap-3 md:col-span-5"><button class="btn">Apply for leave</button><span class="muted">If approved, replacements for your rostered shifts in this period are initiated automatically.</span></div></form>
    <div class="card"><div class="card-title">Application history</div>${rows.length ? `<table class="tbl"><thead><tr><th>Applied</th><th>Type</th><th>Period</th><th>Reason</th><th>Status</th><th>Approver</th><th>Remarks</th><th>Replacements</th><th></th></tr></thead><tbody>${rows.map((l) => { const reps = S.requests.filter((r) => r.leaveId === l.id); return `<tr><td>${T.fmtDT(l.createdAt)}</td><td>${esc(l.leaveType)}</td><td>${T.fmtDate(l.startDate)} – ${T.fmtDate(l.endDate)}</td><td>${esc(l.reason)}</td><td>${badge(l.status)}</td><td>${l.approverId ? esc(emp(l.approverId).name) : "—"}</td><td>${esc(l.remarks || "")}</td><td>${reps.length ? `${reps.filter((r) => r.status === "APPROVED").length}/${reps.length} filled` : "—"}</td><td>${l.status === "PENDING" || (l.status === "APPROVED" && l.startDate > today) ? `<button class="btn-secondary btn-sm" data-act="cancelLeave" data-id="${l.id}">Cancel</button>` : ""}</td></tr>`; }).join("")}</tbody></table>` : empty("No leave applications yet.")}</div>`;
}

function availabilityView(u) {
  const rows = S.unavail.filter((x) => x.employeeId === u.id).sort((a, b) => a.s - b.s);
  return header("My availability", "Periods you cannot be considered for replacement duty. Leave and rostered shifts are accounted for automatically.") +
    `<div class="card mb-4 text-sm"><b>Eligibility:</b> ${[u.eligibleInCharge && "Shift In-charge (Category II)", u.eligibleWorking && "Working level (Category I)"].filter(Boolean).join(" and ") || "Not in the replacement pool"} · <b>Weekly off:</b> ${u.weeklyOff == null ? "Rotational" : T.WEEKDAYS[u.weeklyOff]}</div>
    <form data-form="addUnavail" class="card mb-6 grid gap-3 md:grid-cols-5"><div><label class="label">Type</label><select class="input" name="type">${Object.entries(UNAV_LABEL).map(([k, v]) => opt(k, v)).join("")}</select></div><div><label class="label">From (IST)</label><input class="input" type="datetime-local" name="start" required></div><div><label class="label">To (IST)</label><input class="input" type="datetime-local" name="end" required></div><div class="md:col-span-2"><label class="label">Note</label><input class="input" name="note"></div><div class="md:col-span-5"><button class="btn">Add unavailability</button></div></form>
    <div class="card">${rows.length ? `<table class="tbl"><thead><tr><th>Type</th><th>From</th><th>To</th><th>Note</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td>${UNAV_LABEL[r.type]}</td><td>${T.fmtDT(r.s)}</td><td>${T.fmtDT(r.e)}</td><td>${esc(r.note || "")}</td><td><button class="btn-secondary btn-sm" data-act="delUnavail" data-id="${r.id}">Remove</button></td></tr>`).join("")}</tbody></table>` : empty("No unavailability recorded.")}</div>`;
}

// ---------- replacements ----------
function replacementsView(u, q) {
  const seeAll = hasRole(u, "HOD", "SHIFT_INCHARGE");
  const rows = S.requests.filter((r) => (!q.status || r.status === q.status) && (seeAll || r.requestedById === u.id || S.attempts.some((t) => t.requestId === r.id && (t.candidateId === u.id || t.approverId === u.id)))).sort((a, b) => b.createdAt - a.createdAt);
  const mine = S.assignments.filter((a) => a.employeeId === u.id && a.status === "ACTIVE" && a.s > Date.now() && !S.requests.some((r) => r.assignmentId === a.id && r.status === "PENDING_APPROVAL")).sort((a, b) => a.s - b.s).slice(0, 40);
  return header("Shift replacements", "The system proposes the most suitable eligible and available employee; on HoD rejection the next in priority is proposed automatically.") +
    (mine.length ? `<form data-form="requestReplacement" class="card mb-6 flex flex-wrap items-end gap-2"><div class="w-full text-sm font-semibold">Request a replacement for one of my shifts</div><div><label class="label">Shift</label><select name="assignmentId" class="input w-96">${mine.map((a) => opt(a.id, `${T.fmtDate(a.date)} · ${shiftType(a.shiftTypeId).name} (${shiftType(a.shiftTypeId).startTime}–${shiftType(a.shiftTypeId).endTime}) · ${catLabel(a.category)}`)).join("")}</select></div><div class="flex-1"><label class="label">Reason</label><input class="input" name="reason" required></div><button class="btn">Request replacement</button></form>` : "") +
    `<div class="mb-3 flex flex-wrap gap-1 text-sm">${[["", "All"], ["PENDING_APPROVAL", "Pending approval"], ["APPROVED", "Approved"], ["EXHAUSTED", "Exhausted"], ["CANCELLED", "Cancelled"]].map(([s, l]) => `<a href="#/replacements${s ? "?status=" + s : ""}" class="rounded px-2 py-1 ${(q.status || "") === s ? "bg-brand-600 text-white" : "bg-white"}">${l}</a>`).join("")}</div>
    <div class="card">${rows.length ? `<table class="tbl"><thead><tr><th>Shift</th><th>Category</th><th>Original</th><th>Reason</th><th>Status</th><th>Current / final</th><th>Iterations</th><th>Raised</th></tr></thead><tbody>${rows.map((r) => { const a = S.assignments.find((x) => x.id === r.assignmentId); const atts = S.attempts.filter((t) => t.requestId === r.id); const cur = r.resultAssignmentId ? emp(S.assignments.find((x) => x.id === r.resultAssignmentId).employeeId).name : r.status === "PENDING_APPROVAL" && atts.length ? emp(atts[atts.length - 1].candidateId).name : "—"; return `<tr><td><a class="link" href="#/replacement/${r.id}">${T.fmtDate(a.date)} · ${esc(shiftType(a.shiftTypeId).name)}</a></td><td>${catLabel(r.category)}</td><td>${esc(emp(a.employeeId).name)}</td><td class="max-w-56 truncate">${esc(r.reason)}</td><td>${badge(r.status)}</td><td>${esc(cur)}</td><td class="text-center">${atts.length}</td><td>${T.fmtDT(r.createdAt)}</td></tr>`; }).join("")}</tbody></table>` : empty("No replacement requests.")}</div>`;
}

function replacementDetail(u, id) {
  const r = S.requests.find((x) => x.id === id); if (!r) return header("Request not found");
  const a = S.assignments.find((x) => x.id === r.assignmentId); const st = shiftType(a.shiftTypeId); const orig = emp(a.employeeId);
  const atts = S.attempts.filter((t) => t.requestId === r.id).sort((x, y) => x.iteration - y.iteration);
  const pending = atts.find((t) => t.status === "PENDING"); const canDecide = pending && (pending.approverId === u.id || u.roles.includes("ADMIN"));
  const latest = [...atts].reverse().find((t) => t.snapshot); const snap = r.status === "EXHAUSTED" && r.finalSnapshot ? r.finalSnapshot : latest && latest.snapshot;
  const logs = S.audit.filter((l) => l.entityId === r.id || l.entityId === a.id);
  return header(`Replacement · ${st.name} shift, ${T.fmtDate(a.date)}`, `${st.startTime}–${st.endTime} IST · ${catLabel(r.category)} · Original: ${orig.name} (${dept(orig.departmentId).code})`, badge(r.status)) +
    `<div class="grid gap-4 lg:grid-cols-3"><div class="card lg:col-span-2"><div class="card-title">Approval iterations</div>
      ${atts.length ? `<table class="tbl"><thead><tr><th>#</th><th>Proposed employee</th><th>Approving authority</th><th>Status</th><th>Remarks</th><th>Proposed / decided</th></tr></thead><tbody>${atts.map((t) => `<tr><td>${t.iteration}</td><td>${esc(emp(t.candidateId).name)} <span class="text-xs text-slate-400">${dept(emp(t.candidateId).departmentId).code}</span></td><td>${esc(emp(t.approverId).name)}${t.escalatedAt ? `<div class="text-xs text-amber-700">escalated</div>` : ""}</td><td>${badge(t.status)}</td><td>${esc(t.remarks || "")}</td><td class="text-xs">${T.fmtDT(t.createdAt)}<br>${T.fmtDT(t.decidedAt)}</td></tr>`).join("")}</tbody></table>` : empty("No candidate has been proposed.")}
      ${pending && !canDecide ? `<p class="mt-3 text-sm text-slate-600">Awaiting decision by <b>${esc(emp(pending.approverId).name)}</b>. <button class="link" data-act="login" data-id="${pending.approverId}">Switch to that user to decide →</button></p>` : ""}
      ${canDecide ? `<form data-form="decideAttempt" class="mt-4 rounded-md border border-amber-300 bg-amber-50 p-3"><input type="hidden" name="id" value="${pending.id}"><div class="mb-2 text-sm">Approve <b>${esc(emp(pending.candidateId).name)}</b> to perform this shift in place of <b>${esc(orig.name)}</b>?</div><textarea class="input mb-2" name="remarks" rows="2" placeholder="Remarks (mandatory for rejection)"></textarea><div class="flex gap-2"><button class="btn" value="approve">Approve</button><button class="btn-danger" value="reject">Reject &amp; propose next</button></div></form>` : ""}
      ${r.status === "APPROVED" ? `<div class="mt-4 rounded-md border border-green-300 bg-green-50 p-3 text-sm">Roster revised: <b>${esc(emp(S.assignments.find((x) => x.id === r.resultAssignmentId).employeeId).name)}</b> performs this shift.</div>` : ""}
      ${r.status === "EXHAUSTED" ? `<div class="mt-4 rounded-md border border-red-300 bg-red-50 p-3 text-sm">All eligible alternatives are exhausted. The shift is unfilled — arrange cover manually.</div>` : ""}
      ${r.status === "PENDING_APPROVAL" && (r.requestedById === u.id || hasRole(u, "SHIFT_INCHARGE")) ? `<form data-form="cancelRequest" class="mt-3 flex gap-2"><input type="hidden" name="id" value="${r.id}"><input class="input" name="remarks" placeholder="Reason for cancelling" required><button class="btn-secondary">Cancel request</button></form>` : ""}
    </div><div class="card"><div class="card-title">Request</div><dl class="space-y-1 text-sm"><div><span class="text-slate-500">Requested by:</span> ${esc(emp(r.requestedById).name)}</div><div><span class="text-slate-500">Reason:</span> ${esc(r.reason)}</div><div><span class="text-slate-500">Raised:</span> ${T.fmtDT(r.createdAt)}</div>${r.closedAt ? `<div><span class="text-slate-500">Closed:</span> ${T.fmtDT(r.closedAt)}</div>` : ""}</dl></div></div>` +
    (snap ? `<div class="mt-4 grid gap-4 lg:grid-cols-2"><div class="card"><div class="card-title">Priority list — ${r.status === "EXHAUSTED" ? "final search" : "iteration " + latest.iteration}</div><p class="mb-2 text-xs text-slate-500">Rules: ${snap.rules.map((x) => PRIORITY_RULES[x]).join(" → ")} → employee code. Previously rejected employees excluded.</p>${snap.ranked.length ? `<table class="tbl"><thead><tr><th>Rank</th><th>Employee</th><th>Dept</th><th class="text-center">Duties</th><th>Last duty</th></tr></thead><tbody>${snap.ranked.map((c) => `<tr class="${latest && c.id === latest.candidateId && r.status !== "EXHAUSTED" ? "bg-amber-50 font-medium" : ""}"><td>${c.rank}</td><td>${esc(c.name)}</td><td>${esc(c.department)}</td><td class="text-center">${c.dutyCount}</td><td>${c.lastDutyAt ? T.fmtDT(c.lastDutyAt) : "Never"}</td></tr>`).join("")}</tbody></table>` : empty("No eligible employee was available.")}</div>
      <div class="card"><div class="card-title">Eligible but unavailable</div>${snap.unavailable.length ? `<table class="tbl"><tbody>${snap.unavailable.map((c) => `<tr><td class="whitespace-nowrap">${esc(c.name)} <span class="text-xs text-slate-400">${esc(c.department)}</span></td><td class="text-xs text-slate-600">${esc(c.reasons.join("; "))}</td></tr>`).join("")}</tbody></table>` : empty("None.")}</div></div>` : "") +
    `<div class="card mt-4"><div class="card-title">Audit trail</div><table class="tbl"><thead><tr><th>When</th><th>Action</th><th>By</th><th>Employee</th><th>Status</th><th>Remarks</th></tr></thead><tbody>${logs.map((l) => `<tr><td class="whitespace-nowrap">${T.fmtDT(l.at)}</td><td>${l.action}</td><td>${esc(l.actorName)}</td><td>${esc(l.subjectName || "")}</td><td class="text-xs">${l.previousStatus || ""}${l.previousStatus || l.newStatus ? " → " : ""}${l.newStatus || ""}</td><td>${esc(l.remarks || "")}</td></tr>`).join("")}</tbody></table></div>`;
}

function approvalsView(u) {
  const atts = S.attempts.filter((t) => t.status === "PENDING" && t.approverId === u.id);
  const leaves = S.leaves.filter((l) => l.status === "PENDING" && l.approverId === u.id);
  const posts = S.postings.filter((p) => p.status === "PENDING" && p.approverId === u.id);
  return header("Pending approvals", "Items awaiting your decision (as HoD or delegate).", hasRole(u, "ADMIN") ? `<button class="btn-secondary" data-act="simulate">Simulate +13h (reminders &amp; escalation)</button>` : "") +
    `<div class="card mb-6"><div class="card-title">Shift replacement proposals (${atts.length})</div>${atts.length ? atts.map((t) => { const r = S.requests.find((x) => x.id === t.requestId); const a = S.assignments.find((x) => x.id === r.assignmentId); const c = emp(t.candidateId); return `<form data-form="decideAttempt" class="grid gap-2 border-b border-slate-100 py-3 md:grid-cols-12 md:items-center"><input type="hidden" name="id" value="${t.id}"><div class="text-sm md:col-span-5"><a class="link font-medium" href="#/replacement/${r.id}">${esc(shiftType(a.shiftTypeId).name)} shift · ${T.fmtDate(a.date)}</a><div class="text-slate-600">${catLabel(a.category)} · replacing ${esc(emp(a.employeeId).name)}</div><div>Proposed: <b>${esc(c.name)}</b> (${dept(c.departmentId).code}) · iteration ${t.iteration}</div></div><input class="input md:col-span-4" name="remarks" placeholder="Remarks (mandatory to reject)"><div class="flex gap-2 md:col-span-3"><button class="btn" value="approve">Approve</button><button class="btn-danger" value="reject">Reject</button></div></form>`; }).join("") : empty("No pending replacement approvals.")}</div>
    <div class="card mb-6"><div class="card-title">Shift duty entries (${posts.length})</div>${posts.length ? posts.map((p) => { const e = emp(p.employeeId); const n = S.assignments.filter((a) => a.employeeId === p.employeeId && a.status === "ACTIVE" && a.date >= p.startDate && a.date <= p.endDate).length; return `<form data-form="decidePosting" class="grid gap-2 border-b border-slate-100 py-3 md:grid-cols-12 md:items-center"><input type="hidden" name="id" value="${p.id}"><div class="text-sm md:col-span-5"><div class="font-medium">${esc(e.name)} <span class="text-slate-400">(${esc(dept(e.departmentId).code)})</span></div><div>${esc(p.region)}: ${T.fmtDate(p.startDate)} – ${T.fmtDate(p.endDate)} · ${overlapDays(p.startDate, p.endDate, p.startDate, p.endDate)} day(s)</div>${p.purpose ? `<div class="text-slate-600">${esc(p.purpose)}</div>` : ""}${n ? `<div class="text-xs font-medium text-amber-700">${n} shift(s) are also rostered for this executive in this period — arrange replacement separately if needed.</div>` : ""}<div class="text-xs text-slate-400">Entered ${T.fmtDT(p.createdAt)}${p.createdById !== p.employeeId ? ` by ${esc(emp(p.createdById).name)}` : ""}</div></div><input class="input md:col-span-4" name="remarks" placeholder="Remarks (mandatory to reject)"><div class="flex gap-2 md:col-span-3"><button class="btn" name="d" value="approve">Approve</button><button class="btn-danger" name="d" value="reject">Reject</button></div></form>`; }).join("") : empty("No pending shift duty entries.")}</div>
    <div class="card"><div class="card-title">Leave applications (${leaves.length})</div>${leaves.length ? leaves.map((l) => { const e = emp(l.employeeId); const n = S.assignments.filter((a) => a.employeeId === l.employeeId && a.status === "ACTIVE" && a.date >= l.startDate && a.date <= l.endDate).length; return `<form data-form="decideLeave" class="grid gap-2 border-b border-slate-100 py-3 md:grid-cols-12 md:items-center"><input type="hidden" name="id" value="${l.id}"><div class="text-sm md:col-span-5"><div class="font-medium">${esc(e.name)} <span class="text-slate-400">(${dept(e.departmentId).code})</span></div><div>${esc(l.leaveType)}: ${T.fmtDate(l.startDate)} – ${T.fmtDate(l.endDate)}</div><div class="text-slate-600">${esc(l.reason)}</div>${n ? `<div class="text-xs font-medium text-amber-700">${n} rostered shift(s) affected — replacement will start automatically on approval.</div>` : ""}</div><input class="input md:col-span-4" name="remarks" placeholder="Remarks (mandatory to reject)"><div class="flex gap-2 md:col-span-3"><button class="btn" value="approve">Approve</button><button class="btn-danger" value="reject">Reject</button></div></form>`; }).join("") : empty("No pending leave applications.")}</div>`;
}

function notificationsView(u) {
  const rows = S.notifications.filter((n) => n.userId === u.id).sort((a, b) => b.at - a.at);
  const html = header("Notifications", "In production these are also sent by email (Microsoft Graph) and optionally Teams.", `<button class="btn-secondary" data-act="readAll">Mark all read</button>`) +
    `<div class="card divide-y divide-slate-100 p-0">${rows.length ? rows.map((n) => `<div class="px-4 py-3 ${n.read ? "" : "bg-blue-50/60"}"><div class="flex justify-between gap-4"><div class="font-medium">${n.read ? "" : `<span class="mr-1 inline-block h-2 w-2 rounded-full bg-brand-600"></span>`}${esc(n.title)}</div><div class="shrink-0 text-xs text-slate-400">${T.fmtDT(n.at)}</div></div><div class="text-sm text-slate-600">${esc(n.body)}</div>${n.link ? `<a href="${n.link}" class="link text-xs">Open →</a>` : ""}</div>`).join("") : empty("No notifications.")}</div>`;
  return html;
}

// ---------- shift duty & days in shift ----------
function shiftDutyView(u, q) {
  const staff = hasRole(u, "HOD", "SHIFT_INCHARGE"); const isAdmin = u.roles.includes("ADMIN"); const today = T.todayStr();
  const mStart = today.slice(0, 8) + "01"; const mEnd = T.add(T.add(mStart, 32).slice(0, 8) + "01", -1);
  let from = /^\d{4}-\d{2}-\d{2}$/.test(q.from || "") ? q.from : mStart, to = /^\d{4}-\d{2}-\d{2}$/.test(q.to || "") ? q.to : mEnd;
  if (to < from) [from, to] = [to, from];
  const month = (d) => { const s = d.slice(0, 8) + "01"; return [s, T.add(T.add(s, 32).slice(0, 8) + "01", -1)]; };
  const prev = month(T.add(from, -1)), next = month(T.add(mEnd, 1));
  const link = (f, t) => `#/shift-duty?from=${f}&to=${t}`;
  const regions = S.settings.shiftRegions; const codes = S.shiftTypes.map((s) => s.code);
  const rows = shiftDaySummary(from, to, staff ? null : u.id).filter((r) => r.total || r.pending || !staff).sort((a, b) => b.total - a.total || a.e.name.localeCompare(b.e.name));
  const entries = S.postings.filter((p) => p.startDate <= to && p.endDate >= from && (staff || p.employeeId === u.id)).sort((a, b) => (b.startDate.localeCompare(a.startDate)) || b.createdAt - a.createdAt);
  const total = rows.reduce((s, r) => s + r.total, 0);
  const who = staff ? `<select class="input" name="employeeId">${S.employees.filter((e) => e.active).sort((a, b) => a.name.localeCompare(b.name)).map((e) => opt(e.id, `${e.name} (${e.empCode}, ${dept(e.departmentId).code})`, e.id === u.id)).join("")}</select>` : `<input class="input" value="${esc(u.name)} (${esc(u.empCode)})" disabled>`;
  return header("Shift duty & days in shift", `Record shift duty at a region for a period; the HoD approves it. Today: ${T.fmtDate(today)}.`) +
    `<form data-form="addPosting" class="card mb-6 grid gap-3 md:grid-cols-12"><div class="card-title md:col-span-12">Add shift duty</div>
      <div class="md:col-span-3"><label class="label">Executive</label>${who}</div>
      <div class="md:col-span-2"><label class="label">Region</label><select class="input" name="region">${regions.map((r) => opt(r, r)).join("")}</select></div>
      <div class="md:col-span-2"><label class="label">From date</label><input class="input" type="date" name="from" value="${today}" required></div>
      <div class="md:col-span-2"><label class="label">To date</label><input class="input" type="date" name="to" value="${today}" required></div>
      <div class="md:col-span-3"><label class="label">Purpose / remarks</label><input class="input" name="purpose" placeholder="Optional"></div>
      <div class="flex flex-wrap items-center gap-3 md:col-span-12"><button class="btn">Submit for HoD approval</button><span class="muted">Goes to the executive's HoD (or delegate). Overlapping entries for the same executive are refused. Every change is logged in the audit trail.</span></div></form>
    <div class="card mb-4 flex flex-wrap items-end gap-2"><div><label class="label">From</label><input class="input" type="date" id="sdFrom" value="${from}"></div><div><label class="label">To</label><input class="input" type="date" id="sdTo" value="${to}"></div>
      <button class="btn" data-act="sdShow">Show</button><a class="btn-secondary" href="${link(...prev)}">Previous month</a><a class="btn-secondary" href="${link(mStart, mEnd)}">This month</a><a class="btn-secondary" href="${link(...next)}">Next month</a></div>
    <div class="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">${stat("Period", `${overlapDays(from, to, from, to)} days`)}${stat(staff ? "Executives in shift" : "My days in shift", staff ? rows.filter((r) => r.total).length : total, "text-blue-700")}${stat("Total shift days", total, "text-emerald-700")}${stat("Pending HoD approval", entries.filter((p) => p.status === "PENDING").length, "text-amber-700")}</div>
    <div class="card mb-6"><div class="card-title">Days in shift per executive · ${T.fmtDate(from)} – ${T.fmtDate(to)}</div>${rows.length ? `<table class="tbl"><thead><tr><th>Code</th><th>Executive</th><th>Department</th>${regions.map((r) => `<th class="text-right">${esc(r)}</th>`).join("")}${codes.map((c) => `<th class="text-right">${c}</th>`).join("")}<th class="text-right">Total days</th><th class="text-right">Pending</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.e.empCode)}</td><td><div class="font-medium">${esc(r.e.name)}</div><div class="text-xs text-muted-foreground">${esc(r.e.designation)}</div></td><td>${esc(dept(r.e.departmentId).name)}</td>${regions.map((g) => `<td class="text-right tabular-nums">${r.regionDays[g] || "—"}</td>`).join("")}${codes.map((c) => `<td class="text-right tabular-nums">${r.rostered[c] || "—"}</td>`).join("")}<td class="text-right font-bold tabular-nums">${r.total}</td><td class="text-right">${r.pending ? badge(String(r.pending), "amber") : "—"}</td></tr>`).join("")}</tbody></table>` : empty("No shift days in this period.")}
      <p class="muted mt-3">Region columns count approved shift-duty days. ${codes.join(" / ")} count shifts rostered in this app. Total days counts each calendar day once. Pending days are not included in the total.</p></div>
    <div class="card mb-6"><div class="card-title">Shift duty entries (${entries.length})</div>${entries.length ? `<table class="tbl"><thead><tr><th>Executive</th><th>Region</th><th>Period</th><th class="text-right">Days</th><th>Purpose</th><th>Status</th><th>HoD</th><th>Entered</th><th></th></tr></thead><tbody>${entries.map((p) => { const e = emp(p.employeeId); const can = (p.employeeId === u.id || p.createdById === u.id || isAdmin) && (p.status === "PENDING" || (p.status === "APPROVED" && p.startDate > today)); return `<tr><td><div class="font-medium">${esc(e.name)}</div><div class="text-xs text-muted-foreground">${esc(e.empCode)} · ${esc(dept(e.departmentId).code)}</div></td><td>${esc(p.region)}</td><td class="whitespace-nowrap">${T.fmtDate(p.startDate)} – ${T.fmtDate(p.endDate)}</td><td class="text-right">${overlapDays(p.startDate, p.endDate, p.startDate, p.endDate)}</td><td>${esc(p.purpose || "")}</td><td>${badge(p.status)}${p.remarks ? `<div class="mt-1 text-xs text-muted-foreground">${esc(p.remarks)}</div>` : ""}</td><td>${esc(emp(p.approverId)?.name || "—")}${p.decidedAt ? `<div class="text-xs text-muted-foreground">${T.fmtDT(p.decidedAt)}</div>` : ""}</td><td class="whitespace-nowrap">${T.fmtDT(p.createdAt)}${p.createdById !== p.employeeId ? `<div class="text-xs text-muted-foreground">by ${esc(emp(p.createdById).name)}</div>` : ""}</td><td>${can ? `<button class="btn-secondary btn-sm" data-act="cancelPosting" data-id="${p.id}">Cancel</button>` : ""}</td></tr>`; }).join("")}</tbody></table>` : empty("No shift duty entries overlap this period.")}</div>
    ${isAdmin ? `<form data-form="saveRegions" class="card grid gap-3 md:grid-cols-12 md:items-end"><div class="card-title md:col-span-12">Regions (administrator)</div><div class="md:col-span-9"><label class="label">Regions / control rooms, comma separated</label><input class="input" name="regions" value="${esc(regions.join(", "))}"></div><div class="md:col-span-3"><button class="btn w-full">Save regions</button></div></form>` : ""}`;
}

// ---------- reports ----------
const REPORTS = {
  "duty-ledger": ["Employee-wise replacement duty ledger", () => {
    const ref = T.dayRange(S.settings.referenceStartDate, S.settings.referenceStartDate).s; const now = Date.now();
    const rows = S.employees.filter((e) => e.active && (e.eligibleWorking || e.eligibleInCharge)).map((e) => { const d = S.assignments.filter((a) => a.employeeId === e.id && a.isReplacement && a.status === "ACTIVE" && a.s >= ref); const done = d.filter((a) => a.e <= now); return { e, done: done.length, up: d.length - done.length, last: done.reduce((m, a) => Math.max(m, a.e), 0) || null }; })
      .sort((a, b) => a.done - b.done || (a.last || 0) - (b.last || 0) || a.e.empCode.localeCompare(b.e.empCode));
    return { cols: ["Order", "Code", "Employee", "Department", "Eligibility", "Completed", "Upcoming", "Last duty"], rows: rows.map((x, i) => [i + 1, x.e.empCode, x.e.name, dept(x.e.departmentId).name, [x.e.eligibleInCharge && "In-charge", x.e.eligibleWorking && "Working"].filter(Boolean).join(", "), x.done, x.up, x.last ? T.fmtDT(x.last) : "Never"]) };
  }],
  "replacement-history": ["Replacement history", () => ({ cols: ["Date", "Shift", "Category", "Replacing employee", "Department", "Original employee", "Status"], rows: S.assignments.filter((a) => a.isReplacement && a.status === "ACTIVE").sort((a, b) => a.s - b.s).map((a) => [a.date, shiftType(a.shiftTypeId).name, catLabel(a.category), emp(a.employeeId).name, dept(emp(a.employeeId).departmentId).name, emp(a.originalEmployeeId).name, a.e <= Date.now() ? "Completed" : "Scheduled"]) })],
  "leave-history": ["Leave history", () => ({ cols: ["Employee", "Type", "From", "To", "Status", "Approver", "Remarks"], rows: S.leaves.map((l) => [emp(l.employeeId).name, l.leaveType, l.startDate, l.endDate, l.status, l.approverId ? emp(l.approverId).name : "", l.remarks || ""]) })],
  turnaround: ["Approval turnaround time", () => ({ cols: ["Type", "Employee", "Approver", "Decision", "Submitted", "Decided", "Hours"], rows: [...S.leaves.filter((l) => l.decidedAt).map((l) => ["Leave", emp(l.employeeId).name, emp(l.approverId).name, l.status, T.fmtDT(l.createdAt), T.fmtDT(l.decidedAt), ((l.decidedAt - l.createdAt) / 3600000).toFixed(1)]), ...S.attempts.filter((t) => t.decidedAt && ["APPROVED", "REJECTED"].includes(t.status)).map((t) => ["Replacement", emp(t.candidateId).name, emp(t.approverId).name, t.status, T.fmtDT(t.createdAt), T.fmtDT(t.decidedAt), ((t.decidedAt - t.createdAt) / 3600000).toFixed(1)])] })],
  rejections: ["Rejection history", () => ({ cols: ["Shift date", "Shift", "Proposed", "Iteration", "Outcome", "By", "Remarks"], rows: S.attempts.filter((t) => ["REJECTED", "WITHDRAWN"].includes(t.status)).map((t) => { const a = S.assignments.find((x) => x.id === S.requests.find((r) => r.id === t.requestId).assignmentId); return [a.date, shiftType(a.shiftTypeId).name, emp(t.candidateId).name, t.iteration, t.status, emp(t.approverId).name, t.remarks || ""]; }) })],
  coverage: ["Shift coverage (next 14 days)", () => ({ cols: ["Date", "Shift", "In-charge", "Working", "Shortfall"], rows: coverage(T.todayStr(), T.add(T.todayStr(), 13)).map((c) => [c.date, c.shift.name, `${c.inCharge}/${c.shift.requiredInCharge}`, `${c.working}/${c.shift.requiredWorking}`, c.shortWorking + c.shortInCharge]) })],
};
function rosterReport(from, to) { return { cols: ["Date", "Shift", "Category", "Employee", "Code", "Department", "Status", "Note"], rows: S.assignments.filter((a) => a.date >= from && a.date <= to && ["ACTIVE", "REPLACED"].includes(a.status)).sort((a, b) => a.s - b.s).map((a) => [a.date, shiftType(a.shiftTypeId).name, catLabel(a.category), emp(a.employeeId).name, emp(a.employeeId).empCode, dept(emp(a.employeeId).departmentId).code, a.status === "REPLACED" ? "Original (replaced)" : a.isReplacement ? "Revised" : "Active", a.isReplacement ? "Replacing " + emp(a.originalEmployeeId).name : ""]) }; }

function reportsView(q) {
  const key = REPORTS[q.r] ? q.r : "duty-ledger"; const r = REPORTS[key][1]();
  return header("Reports", REPORTS[key][0], `<button class="btn-secondary" data-act="csv" data-report="${key}">Excel (CSV)</button><button class="btn-secondary" onclick="window.print()">Print / PDF</button>`) +
    `<div class="no-print mb-4 flex flex-wrap gap-1 text-sm">${Object.entries(REPORTS).map(([k, v]) => `<a href="#/reports?r=${k}" class="rounded px-2 py-1 ${k === key ? "bg-brand-600 text-white" : "bg-white"}">${esc(v[0])}</a>`).join("")}</div>
    <div class="card overflow-x-auto">${r.rows.length ? `<table class="tbl"><thead><tr>${r.cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${r.rows.map((row) => `<tr>${row.map((v) => `<td>${esc(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : empty("No records.")}</div>
    <p class="muted mt-2">The production app exports native .xlsx and formatted PDF.</p>`;
}

function downloadCsv(name, r) {
  const csv = "﻿" + [r.cols, ...r.rows].map((row) => row.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = name + ".csv"; a.click();
}

// ---------- admin ----------
function employeesView() {
  return header("Employee & eligibility master", "Category I / II eligibility and weekly off are independent of department. Changes apply to the next replacement search.") +
    `<div class="card overflow-x-auto"><table class="tbl"><thead><tr><th>Code</th><th>Name</th><th>Dept</th><th>Designation</th><th>Roles</th><th>Cat I (working)</th><th>Cat II (in-charge)</th><th>Weekly off</th><th>Active</th></tr></thead><tbody>${S.employees.map((e) => `<tr><td>${e.empCode}</td><td>${esc(e.name)}</td><td>${dept(e.departmentId).code}</td><td>${esc(e.designation)}</td><td class="text-xs">${e.roles.filter((r) => r !== "EMPLOYEE").join(", ")}</td><td><input type="checkbox" data-act="toggle" data-id="${e.id}" data-field="eligibleWorking" ${e.eligibleWorking ? "checked" : ""}></td><td><input type="checkbox" data-act="toggle" data-id="${e.id}" data-field="eligibleInCharge" ${e.eligibleInCharge ? "checked" : ""}></td><td><select class="input" data-act="weeklyOff" data-id="${e.id}"><option value="">Rotational</option>${T.WEEKDAYS.map((w, i) => opt(i, w, e.weeklyOff === i)).join("")}</select></td><td><input type="checkbox" data-act="toggle" data-id="${e.id}" data-field="active" ${e.active ? "checked" : ""}></td></tr>`).join("")}</tbody></table></div>`;
}

// ---------- shift teams & rotation (admin) ----------
function rotationView() {
  const R = S.rotation; const pat = R.pattern; const codes = S.shiftTypes.map((t) => t.code);
  const RC = ["bg-amber-100 text-amber-900", "bg-sky-100 text-sky-900", "bg-indigo-200 text-indigo-900", "bg-emerald-100 text-emerald-900"];
  const col = (c) => (c === OFF ? "text-slate-400" : RC[Math.max(0, codes.indexOf(c)) % RC.length]);
  const problems = checkCoverage(pat, R.teams, codes);
  const today = T.todayStr();
  const days = Array.from({ length: pat.length * 2 }, (_, i) => T.add(today, i));
  const working = pat.filter((c) => c !== OFF).length;
  const needed = working ? Math.round((codes.length * pat.length) / working) : 0;
  const inTeam = new Set(R.teams.flatMap((t) => t.members.map((m) => m.employeeId)));
  const free = S.employees.filter((e) => e.active && !inTeam.has(e.id) && (e.eligibleWorking || e.eligibleInCharge)).sort((a, b) => a.name.localeCompare(b.name));
  const sugg = suggestedOffsets(pat.length, R.teams.length + 1).at(-1);
  const wd = (d) => ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"][T.dow(d)];
  const last = S.lastGeneration;
  const teamCard = (t) => {
    const ic = t.members.filter((m) => m.category === "IN_CHARGE").length; const w = t.members.length - ic;
    const short = S.shiftTypes.some((st) => ic < st.requiredInCharge || w < st.requiredWorking);
    const members = [...t.members].sort((a, b) => (a.category === b.category ? 0 : a.category === "IN_CHARGE" ? -1 : 1));
    return `<div class="card">
      <form data-form="saveTeam" class="mb-3 flex flex-wrap items-end gap-2"><input type="hidden" name="id" value="${t.id}"><div class="flex-1"><label class="label">Team name</label><input class="input" name="name" value="${esc(t.name)}" required></div><div><label class="label">Offset (days)</label><input class="input sm:w-24" type="number" min="0" max="41" name="offsetDays" value="${t.offsetDays}"></div><button class="btn-secondary">Save</button></form>
      ${members.length ? `<table class="tbl"><tbody>${members.map((m) => { const e = emp(m.employeeId); return `<tr><td class="${m.category === "IN_CHARGE" ? "font-semibold" : ""}">${esc(e.name)} <span class="text-xs text-slate-400">${dept(e.departmentId).code}</span></td><td>${m.category === "IN_CHARGE" ? badge("In-charge", "blue") : "Working"}</td><td class="text-right"><button class="btn-secondary btn-sm" data-act="removeMember" data-team="${t.id}" data-id="${e.id}">Remove</button></td></tr>`; }).join("")}</tbody></table>` : empty("No members.")}
      <div class="mt-1 text-xs ${short ? "text-red-600" : "text-slate-500"}">${ic} in-charge, ${w} working — ${short ? "below the staffing requirement" : "meets requirements"}</div>
      ${free.length ? `<form data-form="addMember" class="mt-3 flex flex-wrap items-end gap-2 border-t border-border pt-3"><input type="hidden" name="teamId" value="${t.id}"><select name="employeeId" class="input min-w-0 flex-1">${free.map((e) => opt(e.id, `${e.name} (${dept(e.departmentId).code})`)).join("")}</select><select name="category" class="input sm:w-40"><option value="WORKING">Working level</option><option value="IN_CHARGE">Shift In-charge</option></select><button class="btn">Add</button></form>` : ""}
      <div class="mt-2 text-right"><button class="text-xs text-red-600 hover:underline" data-act="deleteTeam" data-id="${t.id}">Delete team</button></div>
    </div>`;
  };
  return header("Shift teams & rotation", "Every team follows the same cycle, shifted by its offset. Generate the roster for a period to publish it.") + `
  <div class="grid gap-4 lg:grid-cols-2">
    <form data-form="saveRotation" class="card space-y-3"><div class="card-title">Rotation cycle</div>
      <div><label class="label">Pattern (shift codes ${codes.join(", ")} or OFF, in order)</label><input class="input font-mono" name="pattern" value="${esc(pat.join(" "))}" required></div>
      <div><label class="label">Cycle start (a team with offset 0 is on day 1 of the pattern)</label><input class="input sm:w-52" type="date" name="anchor" value="${R.anchor}" required></div>
      <p class="muted">${pat.length}-day cycle, ${working} working days. Covering ${codes.length} shifts every day needs <b>${needed} teams</b>.</p>
      <button class="btn">Save rotation</button></form>
    <div class="card"><div class="card-title">Coverage check</div>
      ${problems.length ? `<ul class="list-disc space-y-1 pl-5 text-sm text-red-700">${problems.slice(0, 12).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${R.teams.length ? `<p class="muted mt-2">Tip: with ${R.teams.length} team(s) on a ${pat.length}-day cycle, use offsets ${suggestedOffsets(pat.length, R.teams.length).join(", ")}.</p>` : ""}` : `<p class="text-sm text-green-700">✓ Every shift is covered by exactly one team on every day of the cycle.</p>`}
    </div>
  </div>
  <div class="card mt-4"><div class="card-title">Next ${days.length} days</div>
    ${R.teams.length ? `<table class="min-w-full border-collapse text-xs"><thead><tr><th class="sticky left-0 bg-white px-2 py-1 text-left">Team</th>${days.map((d) => `<th class="px-1 py-1 text-center font-medium text-slate-500">${wd(d)}<br>${Number(d.slice(8))}</th>`).join("")}</tr></thead><tbody>${R.teams.map((t) => `<tr><td class="sticky left-0 whitespace-nowrap bg-white px-2 py-1 font-medium">${esc(t.name)}</td>${days.map((d) => { const c = rotationCode(pat, R.anchor, t.offsetDays, d); return `<td class="px-0.5 py-0.5 text-center"><div class="rounded px-1 ${col(c)}">${c === OFF ? "–" : c}</div></td>`; }).join("")}</tr>`).join("")}</tbody></table>` : empty("No teams yet.")}
  </div>
  <div class="mt-4 grid gap-4 lg:grid-cols-2">
    ${R.teams.map(teamCard).join("")}
    <form data-form="saveTeam" class="card flex flex-wrap items-end gap-2"><div class="card-title">Add team</div><div class="flex-1"><label class="label">Team name</label><input class="input" name="name" placeholder="Team ${String.fromCharCode(65 + R.teams.length)}" required></div><div><label class="label">Offset (days)</label><input class="input sm:w-24" type="number" min="0" max="41" name="offsetDays" value="${sugg}"></div><button class="btn">Add team</button></form>
  </div>
  <form data-form="generateRoster" class="card mt-4 flex flex-wrap items-end gap-2"><div class="card-title">Generate / publish roster</div>
    <div><label class="label">From</label><input class="input" type="date" name="from" value="${today}" required></div>
    <div><label class="label">To</label><input class="input" type="date" name="to" value="${T.add(today, 59)}" required></div>
    <button class="btn">Generate roster</button>
    <p class="muted w-full">Safe to re-run: days already rostered are left as they are. Slots blocked by approved leave, unavailability or the rest period are skipped and appear as shortages on the roster. Team members are notified.</p>
    ${last ? `<div class="w-full rounded-lg border border-border bg-muted/30 p-3 text-sm"><b>Last run</b> (${T.fmtDT(last.at)}): ${T.fmtDate(last.from)} – ${T.fmtDate(last.to)}, ${last.created} created, ${last.skipped.length} skipped. <a class="link" href="#/roster?view=month&date=${last.from}">View roster →</a>${last.skipped.length ? `<ul class="mt-2 max-h-48 list-disc overflow-auto pl-5 text-xs text-amber-800">${last.skipped.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div>` : ""}
  </form>`;
}

function settingsView() {
  const s = S.settings;
  return `<div class="max-w-3xl">` + header("Rules & settings", "Changes are recorded in the audit trail and apply to subsequent replacement searches.") +
    `<form data-form="settings" class="space-y-4"><div class="card space-y-3"><div class="card-title">Replacement priority</div>
      <div><label class="label">Shift history reference start date</label><input class="input w-52" type="date" name="referenceStartDate" value="${s.referenceStartDate}" required></div>
      ${[0, 1, 2].map((i) => `<div><label class="label">Priority rule ${i + 1}</label><select class="input" name="rule${i}">${i ? opt("", "— none —") : ""}${Object.entries(PRIORITY_RULES).map(([k, v]) => opt(k, v, s.priorityRules[i] === k)).join("")}</select></div>`).join("")}
      <label class="flex items-start gap-2 text-sm"><input type="checkbox" name="countScheduledDuties" ${s.countScheduledDuties ? "checked" : ""} class="mt-1"><span>Count approved-but-not-yet-performed duties and open proposals in the ranking.<br><span class="text-slate-500">If off (strict "completed only"), the same employee can be proposed for several upcoming shifts at once.</span></span></label></div>
     <div class="card space-y-3"><div class="card-title">Availability</div><div><label class="label">Minimum rest period between shifts (hours)</label><input class="input w-32" type="number" step="0.5" min="0" max="48" name="restPeriodHours" value="${s.restPeriodHours}"></div>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="weeklyOffBlocksAvailability" ${s.weeklyOffBlocksAvailability ? "checked" : ""}> Employees are unavailable on their fixed weekly off</label>
      <label class="flex items-center gap-2 text-sm"><input type="checkbox" name="holidaysBlockAvailability" ${s.holidaysBlockAvailability ? "checked" : ""}> Nobody is available on public holidays</label></div>
     <div class="card space-y-3"><div class="card-title">Approvals</div><div><label class="label">Approving HoD for a replacement</label><select class="input" name="approverMode">${opt("CANDIDATE_HOD", "HoD of the proposed replacement employee", s.approverMode === "CANDIDATE_HOD")}${opt("REQUESTER_HOD", "HoD of the employee being replaced", s.approverMode === "REQUESTER_HOD")}</select></div>
      <div class="grid grid-cols-2 gap-3"><div><label class="label">Reminder after (hours)</label><input class="input" type="number" min="1" name="approvalReminderHours" value="${s.approvalReminderHours}"></div><div><label class="label">Escalate after (hours)</label><input class="input" type="number" min="1" name="approvalEscalationHours" value="${s.approvalEscalationHours}"></div></div></div>
     <button class="btn">Save configuration</button></form></div>`;
}

function auditView(q) {
  const rows = S.audit.filter((l) => !q.entity || l.entity === q.entity).sort((a, b) => b.at - a.at).slice(0, 300);
  const ents = [...new Set(S.audit.map((l) => l.entity))];
  return header("Audit trail", "Record of applications, replacement decisions, approvals, rejections, overrides and configuration changes.") +
    `<div class="mb-3 flex flex-wrap gap-1 text-sm"><a href="#/admin/audit" class="rounded px-2 py-1 ${!q.entity ? "bg-brand-600 text-white" : "bg-white"}">All</a>${ents.map((e) => `<a href="#/admin/audit?entity=${e}" class="rounded px-2 py-1 ${q.entity === e ? "bg-brand-600 text-white" : "bg-white"}">${e}</a>`).join("")}</div>
    <div class="card overflow-x-auto">${rows.length ? `<table class="tbl"><thead><tr><th>When</th><th>Record</th><th>Action</th><th>By</th><th>Employee</th><th>Previous → revised</th><th>Remarks</th></tr></thead><tbody>${rows.map((l) => `<tr><td class="whitespace-nowrap">${T.fmtDT(l.at)}</td><td class="text-xs">${l.entity}</td><td>${l.action}</td><td>${esc(l.actorName)}</td><td>${esc(l.subjectName || "")}</td><td class="whitespace-nowrap text-xs">${l.previousStatus || "—"} → ${l.newStatus || "—"}</td><td class="max-w-md text-xs">${esc(l.remarks || "")}</td></tr>`).join("")}</tbody></table>` : empty("No audit entries yet — perform some actions.")}</div>`;
}

// ---------- events ----------
function run(fn, go) {
  try {
    const msg = fn(); save(); flash = { msg: msg || "Saved." };
    const target = typeof go === "function" ? go() : go;
    if (target && location.hash !== target) { location.hash = target; return; }
  }
  catch (e) { if (!(e instanceof UserError)) console.error(e); flash = { error: true, msg: e.message }; }
  render();
}

document.addEventListener("submit", (ev) => {
  const f = ev.target.closest("form[data-form]"); if (!f) return; ev.preventDefault();
  const d = Object.fromEntries(new FormData(f)); const u = me(); const btn = ev.submitter;
  const forms = {
    requestReplacement: () => { let id; run(() => { id = createRequest({ assignmentId: d.assignmentId, reason: d.reason, actor: u }); return "Replacement request raised; the most suitable eligible employee has been proposed."; }, () => (id ? "#/replacement/" + id : null)); },
    decideAttempt: () => run(() => decideAttempt({ attemptId: d.id, approve: btn && btn.value === "approve", remarks: d.remarks || "", actor: u })),
    addPosting: () => run(() => addPosting({ actor: u, employeeId: d.employeeId, region: d.region, from: d.from, to: d.to, purpose: d.purpose })),
    decidePosting: () => run(() => decidePosting({ id: d.id, approve: btn && btn.value === "approve", remarks: d.remarks || "", actor: u })),
    saveRegions: () => run(() => saveRegions(d.regions, u)),
    decideLeave: () => run(() => decideLeave({ leaveId: d.id, approve: btn && btn.value === "approve", remarks: d.remarks || "", actor: u })),
    cancelRequest: () => run(() => cancelRequest(d.id, u, d.remarks)),
    applyLeave: () => run(() => applyLeave({ actor: u, leaveType: d.leaveType, from: d.from, to: d.to, reason: d.reason })),
    addUnavail: () => run(() => { const s = T.local(d.start), e = T.local(d.end); if (e <= s) throw new UserError("End must be after start."); S.unavail.push({ id: uid("u"), employeeId: u.id, type: d.type, s, e, note: d.note }); audit({ entity: "Unavailability", entityId: u.id, action: "CREATED", actor: u, remarks: `${d.type} ${d.start} → ${d.end}` }); const n = S.assignments.filter((a) => a.employeeId === u.id && a.status === "ACTIVE" && T.overlaps(a.s, a.e, s, e)).length; return n ? `Saved. This overlaps ${n} rostered shift(s) — raise a replacement request for them.` : "Unavailability saved."; }),
    addAssignment: () => run(() => addAssignment({ ...d, overrideReason: d.overrideReason || "", actor: u })),
    saveRotation: () => run(() => saveRotation(d.pattern, d.anchor, u)),
    saveTeam: () => run(() => saveTeam(d, u)),
    addMember: () => run(() => addTeamMember(d.teamId, d.employeeId, d.category, u)),
    generateRoster: () => run(() => generateRoster(d.from, d.to, u)),
    cancelAssignment: () => run(() => cancelAssignment(d.id, d.reason, u)),
    settings: () => run(() => {
      const rules = [d.rule0, d.rule1, d.rule2].filter(Boolean); if (new Set(rules).size !== rules.length) throw new UserError("Each priority rule may only appear once.");
      if (Number(d.approvalEscalationHours) <= Number(d.approvalReminderHours)) throw new UserError("Escalation must be later than the reminder.");
      const before = { ...S.settings };
      S.settings = { ...S.settings, referenceStartDate: d.referenceStartDate, priorityRules: rules, countScheduledDuties: !!d.countScheduledDuties, restPeriodHours: Number(d.restPeriodHours), weeklyOffBlocksAvailability: !!d.weeklyOffBlocksAvailability, holidaysBlockAvailability: !!d.holidaysBlockAvailability, approverMode: d.approverMode, approvalReminderHours: Number(d.approvalReminderHours), approvalEscalationHours: Number(d.approvalEscalationHours) };
      audit({ entity: "Settings", entityId: "global", action: "UPDATED", actor: u, remarks: Object.keys(S.settings).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(S.settings[k])).map((k) => `${k}: ${JSON.stringify(before[k])} → ${JSON.stringify(S.settings[k])}`).join("; ") || "No changes" });
      return "Configuration saved.";
    }),
  };
  forms[f.dataset.form]();
});

document.addEventListener("click", (ev) => {
  // Close header popovers on outside clicks.
  ["bellPop", "userPop"].forEach((id) => { const p = document.getElementById(id); if (p && !p.classList.contains("hidden") && !p.parentElement.contains(ev.target)) p.classList.add("hidden"); });
  const el = ev.target.closest("[data-act]"); if (!el || el.tagName === "SELECT" || el.type === "checkbox") return;
  const u = me(); const act = el.dataset.act;
  if (act === "openMenu" || act === "closeMenu") { const open = act === "openMenu"; document.getElementById("sidenav").classList.toggle("-translate-x-full", !open); document.querySelector(".menu-backdrop").classList.toggle("hidden", !open); document.body.style.overflow = open ? "hidden" : ""; return; }
  if (act === "collapse") { ui.collapsed = !ui.collapsed; localStorage.setItem("srm_sidebar_collapse", ui.collapsed ? "1" : "0"); document.body.classList.toggle("sidebar-collapse", ui.collapsed); el.classList.toggle("rotate-180", ui.collapsed); return; }
  if (act === "lang") { ui.lang = el.dataset.lang; localStorage.setItem("srm_lang", ui.lang); document.documentElement.lang = ui.lang; render(); return; }
  if (act === "bell" || act === "userMenu") { const id = act === "bell" ? "bellPop" : "userPop"; const other = act === "bell" ? "userPop" : "bellPop"; document.getElementById(other).classList.add("hidden"); document.getElementById(id).classList.toggle("hidden"); return; }
  if (act === "readOne") { const n = S.notifications.find((x) => x.id === el.dataset.id); if (n) { n.read = true; save(); } if (!n || !n.link || location.hash === n.link) { ev.preventDefault(); render(); } return; }
  if (act === "login") { S.currentUserId = el.dataset.id; save(); flash = { msg: `Now acting as ${emp(el.dataset.id).name}.` }; render(); }
  else if (act === "logout") { S.currentUserId = null; save(); location.hash = "#/"; render(); }
  else if (act === "reset") { if (confirm("Reset all demo data?")) { const cur = S.currentUserId; resetDemo(); S.currentUserId = cur; save(); flash = { msg: "Demo data reset." }; location.hash = "#/"; render(); } }
  else if (act === "cancelLeave") run(() => cancelLeave(el.dataset.id, u));
  else if (act === "sdShow") location.hash = `#/shift-duty?from=${document.getElementById("sdFrom").value}&to=${document.getElementById("sdTo").value}`;
  else if (act === "cancelPosting") run(() => cancelPosting(el.dataset.id, u));
  else if (act === "delUnavail") run(() => { S.unavail = S.unavail.filter((x) => x.id !== el.dataset.id); return "Removed."; });
  else if (act === "readAll") run(() => { S.notifications.forEach((n) => { if (n.userId === u.id) n.read = true; }); return "All notifications marked as read."; });
  else if (act === "removeMember") run(() => removeTeamMember(el.dataset.team, el.dataset.id, u));
  else if (act === "deleteTeam") { if (confirm("Delete this team? Shifts already published are kept.")) run(() => deleteTeam(el.dataset.id, u)); }
  else if (act === "simulate") run(() => simulateTimeouts(13));
  else if (act === "csv") { const k = el.dataset.report; downloadCsv(k, k === "roster" ? rosterReport(el.dataset.from, el.dataset.to) : REPORTS[k][1]()); }
});

document.addEventListener("change", (ev) => {
  const el = ev.target.closest("[data-act]"); if (!el) return; const u = me();
  if (el.dataset.act === "switch") { S.currentUserId = el.value; save(); flash = { msg: `Now acting as ${emp(el.value).name}.` }; render(); }
  else if (el.dataset.act === "nav") { const base = el.dataset.base; location.hash = base + (el.value ? `&${el.dataset.param}=${el.value}` : ""); }
  else if (el.dataset.act === "toggle") run(() => { const e = emp(el.dataset.id); e[el.dataset.field] = el.checked; audit({ entity: "Employee", entityId: e.id, action: "UPDATED", actor: u, subjectName: e.name, remarks: `${el.dataset.field} = ${el.checked}` }); return `${e.name} updated.`; });
  else if (el.dataset.act === "weeklyOff") run(() => { const e = emp(el.dataset.id); e.weeklyOff = el.value === "" ? null : Number(el.value); audit({ entity: "Employee", entityId: e.id, action: "UPDATED", actor: u, subjectName: e.name, remarks: `weeklyOff = ${el.value || "rotational"}` }); return `${e.name} updated.`; });
});

document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") ["bellPop", "userPop"].forEach((id) => document.getElementById(id)?.classList.add("hidden")); });
window.addEventListener("hashchange", render);
load();
render();
