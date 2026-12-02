/* UI for the GitHub Pages demo. Hash-routed, renders with template strings. */
"use strict";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const TONE = { APPROVED: "green", ACTIVE: "green", PENDING: "amber", PENDING_APPROVAL: "amber", REJECTED: "red", EXHAUSTED: "red", CANCELLED: "slate", WITHDRAWN: "slate", REPLACED: "purple" };
const TONES = { green: "bg-green-100 text-green-800", red: "bg-red-100 text-red-800", amber: "bg-amber-100 text-amber-800", blue: "bg-blue-100 text-blue-800", slate: "bg-slate-100 text-slate-700", purple: "bg-purple-100 text-purple-800" };
const badge = (s, tone) => `<span class="inline-block rounded px-1.5 py-0.5 text-xs font-medium ${TONES[tone || TONE[s] || "slate"]}">${esc(String(s).replace(/_/g, " "))}</span>`;
const catLabel = (c) => (c === "IN_CHARGE" ? "Shift In-charge" : "Working level");
const empty = (t) => `<p class="py-6 text-center text-sm text-slate-400">${esc(t)}</p>`;
const header = (title, sub = "", actions = "") => `<div class="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h1 class="page-title">${esc(title)}</h1>${sub ? `<p class="muted">${esc(sub)}</p>` : ""}</div><div class="flex flex-wrap gap-2">${actions}</div></div>`;
const stat = (label, v, tone = "text-slate-800", href = "") => `<a ${href ? `href="${href}"` : ""} class="block"><div class="card h-full"><div class="text-3xl font-bold ${tone}">${v}</div><div class="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500">${esc(label)}</div></div></a>`;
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
    else if (path === "/notifications") body = notificationsView(u);
    else if (path === "/reports" && hasRole(u, "HOD", "SHIFT_INCHARGE")) body = reportsView(q);
    else if (path === "/admin/employees" && hasRole(u, "ADMIN")) body = employeesView();
    else if (path === "/admin/settings" && hasRole(u, "ADMIN")) body = settingsView();
    else if (path === "/admin/audit" && hasRole(u, "ADMIN")) body = auditView(q);
    else body = header("Not found or not authorised") + `<a class="link" href="#/">Back to dashboard</a>`;
  } catch (e) { console.error(e); body = `<div class="card text-red-700">Error: ${esc(e.message)}</div>`; }
  const f = flash; flash = null;
  root.innerHTML = shell(u, (f ? `<div class="mb-4 rounded-md border px-3 py-2 text-sm ${f.error ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}">${esc(f.msg)}</div>` : "") + body);
  document.body.style.overflow = "";
  window.scrollTo(0, 0);
}

function shell(u, content) {
  const unread = S.notifications.filter((n) => n.userId === u.id && !n.read).length;
  const pend = S.leaves.filter((l) => l.approverId === u.id && l.status === "PENDING").length + S.attempts.filter((t) => t.approverId === u.id && t.status === "PENDING").length;
  const nav = [["#/", "Dashboard", true], ["#/roster", "Shift roster", true], ["#/leave", "My leave", true], ["#/availability", "My availability", true], ["#/replacements", "Replacements", true], ["#/approvals", "Approvals", hasRole(u, "HOD") || pend > 0, pend], ["#/reports", "Reports", hasRole(u, "HOD", "SHIFT_INCHARGE")], ["#/notifications", "Notifications", true, unread]];
  const admin = [["#/admin/employees", "Employees & eligibility"], ["#/admin/settings", "Rules & settings"], ["#/admin/audit", "Audit trail"]];
  const { path } = route();
  const active = (h) => { const hp = h.slice(1) || "/"; return hp === "/" ? path === "/" : path === hp || path.startsWith(hp.replace(/s$/, "") + "/"); };
  const userSelect = (cls) => `<select data-act="switch" class="input ${cls}" aria-label="Acting as">${S.employees.map((e) => opt(e.id, `${e.name} — ${e.roles.filter((r) => r !== "EMPLOYEE").join(", ").replace(/_/g, " ") || "Employee"}`, e.id === u.id)).join("")}</select>`;
  const linkA = (h, l, c) => `<li><a href="${h}" class="flex items-center justify-between rounded px-3 py-2.5 md:py-1.5 ${active(h) ? "bg-white/15 font-medium text-white" : "hover:bg-white/10"}">${esc(l)}${c ? `<span class="rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-slate-900">${c}</span>` : ""}</a></li>`;
  return `<div class="flex min-h-screen">
  <div data-act="closeMenu" class="menu-backdrop fixed inset-0 z-30 hidden bg-slate-900/50 md:hidden"></div>
  <nav id="sidenav" class="fixed inset-y-0 left-0 z-40 w-64 -translate-x-full overflow-y-auto bg-brand-900 text-slate-200 transition-transform duration-200 md:static md:w-60 md:translate-x-0" aria-label="Main navigation">
    <div class="flex items-center justify-between border-b border-white/10 px-4 py-4"><div><div class="text-[10px] font-semibold uppercase tracking-widest text-blue-300">WRLDC · Demo</div><div class="font-semibold text-white">Regional Shift Roster</div></div><button data-act="closeMenu" class="rounded p-1 text-2xl leading-none text-slate-300 md:hidden" aria-label="Close menu">×</button></div>
    <div class="border-b border-white/10 px-3 py-3 md:hidden"><div class="mb-1 text-xs text-blue-200">Acting as</div>${userSelect("text-slate-800")}</div>
    <ul class="space-y-0.5 p-2 text-sm">${nav.filter((n) => n[2]).map((n) => linkA(n[0], n[1], n[3])).join("")}</ul>
    ${u.roles.includes("ADMIN") ? `<div class="px-5 pt-3 text-[10px] font-semibold uppercase tracking-widest text-blue-300">Administration</div><ul class="space-y-0.5 p-2 text-sm">${admin.map((x) => linkA(x[0], x[1])).join("")}</ul>` : ""}
    <ul class="p-2 text-sm md:hidden"><li><button data-act="logout" class="w-full rounded px-3 py-2.5 text-left hover:bg-white/10">Sign out</button></li></ul>
    <div class="px-5 pb-6 pt-6 text-xs text-blue-200/70">Browser-only demo: data is stored in this browser.<br><button data-act="reset" class="mt-2 underline">Reset demo data</button></div>
  </nav>
  <div class="flex min-w-0 flex-1 flex-col">
    <header class="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 md:static md:px-6 md:py-2.5">
      <div class="flex min-w-0 items-center gap-2">
        <button data-act="openMenu" class="rounded-md p-2 text-slate-700 hover:bg-slate-100 md:hidden" aria-label="Open menu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
        <div class="truncate font-semibold md:hidden">Shift Roster</div>
        <div class="hidden text-sm text-slate-500 md:block">${esc(dept(u.departmentId).name)}</div>
      </div>
      <div class="flex items-center gap-2 text-sm md:gap-3">
        <a href="#/notifications" class="relative rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="Notifications"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>${unread ? `<span class="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-4 text-white">${unread > 99 ? "99+" : unread}</span>` : ""}</a>
        <label class="hidden text-xs text-slate-500 md:block">Acting as</label>
        <div class="hidden md:block">${userSelect("w-72")}</div>
        <button data-act="logout" class="btn-secondary btn-sm hidden md:inline-flex">Sign out</button>
      </div>
    </header>
    <main class="min-w-0 flex-1 p-3 sm:p-4 md:p-6">${content}</main>
  </div></div>`;
}

function loginView() {
  const pick = [["e1", "Administrator"], ["e2", "HoD — System Operation"], ["e3", "HoD — Market Operation"], ["e7", "Shift In-charge (Team A)"], ["e8", "Employee — Amit Shah (shift engineer)"]];
  return `<div class="flex min-h-screen items-center justify-center p-4"><div class="w-full max-w-md">
    <div class="mb-6 text-center"><div class="text-xs font-semibold uppercase tracking-widest text-brand-600">WRLDC</div><h1 class="mt-1 text-2xl font-bold">Regional Shift Roster</h1><p class="muted">Leave &amp; shift replacement management — interactive demo</p></div>
    <div class="card space-y-2"><div class="card-title">Sign in as a demo user</div>
      ${pick.map(([id, l]) => `<button data-act="login" data-id="${id}" class="btn-secondary w-full justify-between"><span>${esc(l)}</span><span class="text-xs text-slate-400">${esc(emp(id).name)}</span></button>`).join("")}
      <p class="pt-2 text-xs text-slate-500">You can switch user at any time from the top bar — e.g. raise a request as an employee, then approve it as the HoD. This demo runs entirely in your browser; the production app (Next.js + PostgreSQL) is in the repository.</p>
    </div></div></div>`;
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
     <div class="mb-3 flex flex-wrap gap-3 text-xs text-slate-600">${S.shiftTypes.map((s) => `<span class="rounded px-1.5 py-0.5 ${color(s.id)}">${s.code} = ${esc(s.name)} ${s.startTime}–${s.endTime}</span>`).join("")}<span>Rotation: ${S.rotation ? S.rotation.pattern.join(" ") : ""} (4 teams, 2 days apart)</span><span><b>Bold</b> = Shift In-charge</span><span class="rounded bg-purple-100 px-1.5 text-purple-800">◆ replacement duty</span><span class="line-through">struck</span> = original (replaced)</div>`;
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
  return header("Pending approvals", "Items awaiting your decision (as HoD or delegate).", hasRole(u, "ADMIN") ? `<button class="btn-secondary" data-act="simulate">Simulate +13h (reminders &amp; escalation)</button>` : "") +
    `<div class="card mb-6"><div class="card-title">Shift replacement proposals (${atts.length})</div>${atts.length ? atts.map((t) => { const r = S.requests.find((x) => x.id === t.requestId); const a = S.assignments.find((x) => x.id === r.assignmentId); const c = emp(t.candidateId); return `<form data-form="decideAttempt" class="grid gap-2 border-b border-slate-100 py-3 md:grid-cols-12 md:items-center"><input type="hidden" name="id" value="${t.id}"><div class="text-sm md:col-span-5"><a class="link font-medium" href="#/replacement/${r.id}">${esc(shiftType(a.shiftTypeId).name)} shift · ${T.fmtDate(a.date)}</a><div class="text-slate-600">${catLabel(a.category)} · replacing ${esc(emp(a.employeeId).name)}</div><div>Proposed: <b>${esc(c.name)}</b> (${dept(c.departmentId).code}) · iteration ${t.iteration}</div></div><input class="input md:col-span-4" name="remarks" placeholder="Remarks (mandatory to reject)"><div class="flex gap-2 md:col-span-3"><button class="btn" value="approve">Approve</button><button class="btn-danger" value="reject">Reject</button></div></form>`; }).join("") : empty("No pending replacement approvals.")}</div>
    <div class="card"><div class="card-title">Leave applications (${leaves.length})</div>${leaves.length ? leaves.map((l) => { const e = emp(l.employeeId); const n = S.assignments.filter((a) => a.employeeId === l.employeeId && a.status === "ACTIVE" && a.date >= l.startDate && a.date <= l.endDate).length; return `<form data-form="decideLeave" class="grid gap-2 border-b border-slate-100 py-3 md:grid-cols-12 md:items-center"><input type="hidden" name="id" value="${l.id}"><div class="text-sm md:col-span-5"><div class="font-medium">${esc(e.name)} <span class="text-slate-400">(${dept(e.departmentId).code})</span></div><div>${esc(l.leaveType)}: ${T.fmtDate(l.startDate)} – ${T.fmtDate(l.endDate)}</div><div class="text-slate-600">${esc(l.reason)}</div>${n ? `<div class="text-xs font-medium text-amber-700">${n} rostered shift(s) affected — replacement will start automatically on approval.</div>` : ""}</div><input class="input md:col-span-4" name="remarks" placeholder="Remarks (mandatory to reject)"><div class="flex gap-2 md:col-span-3"><button class="btn" value="approve">Approve</button><button class="btn-danger" value="reject">Reject</button></div></form>`; }).join("") : empty("No pending leave applications.")}</div>`;
}

function notificationsView(u) {
  const rows = S.notifications.filter((n) => n.userId === u.id).sort((a, b) => b.at - a.at);
  const html = header("Notifications", "In production these are also sent by email (Microsoft Graph) and optionally Teams.", `<button class="btn-secondary" data-act="readAll">Mark all read</button>`) +
    `<div class="card divide-y divide-slate-100 p-0">${rows.length ? rows.map((n) => `<div class="px-4 py-3 ${n.read ? "" : "bg-blue-50/60"}"><div class="flex justify-between gap-4"><div class="font-medium">${n.read ? "" : `<span class="mr-1 inline-block h-2 w-2 rounded-full bg-brand-600"></span>`}${esc(n.title)}</div><div class="shrink-0 text-xs text-slate-400">${T.fmtDT(n.at)}</div></div><div class="text-sm text-slate-600">${esc(n.body)}</div>${n.link ? `<a href="${n.link}" class="link text-xs">Open →</a>` : ""}</div>`).join("") : empty("No notifications.")}</div>`;
  return html;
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
    decideLeave: () => run(() => decideLeave({ leaveId: d.id, approve: btn && btn.value === "approve", remarks: d.remarks || "", actor: u })),
    cancelRequest: () => run(() => cancelRequest(d.id, u, d.remarks)),
    applyLeave: () => run(() => applyLeave({ actor: u, leaveType: d.leaveType, from: d.from, to: d.to, reason: d.reason })),
    addUnavail: () => run(() => { const s = T.local(d.start), e = T.local(d.end); if (e <= s) throw new UserError("End must be after start."); S.unavail.push({ id: uid("u"), employeeId: u.id, type: d.type, s, e, note: d.note }); audit({ entity: "Unavailability", entityId: u.id, action: "CREATED", actor: u, remarks: `${d.type} ${d.start} → ${d.end}` }); const n = S.assignments.filter((a) => a.employeeId === u.id && a.status === "ACTIVE" && T.overlaps(a.s, a.e, s, e)).length; return n ? `Saved. This overlaps ${n} rostered shift(s) — raise a replacement request for them.` : "Unavailability saved."; }),
    addAssignment: () => run(() => addAssignment({ ...d, overrideReason: d.overrideReason || "", actor: u })),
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
  const el = ev.target.closest("[data-act]"); if (!el || el.tagName === "SELECT" || el.type === "checkbox") return;
  const u = me(); const act = el.dataset.act;
  if (act === "openMenu" || act === "closeMenu") { const open = act === "openMenu"; document.getElementById("sidenav").classList.toggle("-translate-x-full", !open); document.querySelector(".menu-backdrop").classList.toggle("hidden", !open); document.body.style.overflow = open ? "hidden" : ""; return; }
  if (act === "login") { S.currentUserId = el.dataset.id; save(); flash = { msg: `Now acting as ${emp(el.dataset.id).name}.` }; render(); }
  else if (act === "logout") { S.currentUserId = null; save(); location.hash = "#/"; render(); }
  else if (act === "reset") { if (confirm("Reset all demo data?")) { const cur = S.currentUserId; resetDemo(); S.currentUserId = cur; save(); flash = { msg: "Demo data reset." }; location.hash = "#/"; render(); } }
  else if (act === "cancelLeave") run(() => cancelLeave(el.dataset.id, u));
  else if (act === "delUnavail") run(() => { S.unavail = S.unavail.filter((x) => x.id !== el.dataset.id); return "Removed."; });
  else if (act === "readAll") run(() => { S.notifications.forEach((n) => { if (n.userId === u.id) n.read = true; }); return "All notifications marked as read."; });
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

window.addEventListener("hashchange", render);
load();
render();
