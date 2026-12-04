/* Browser-only demo of the Shift Roster engine (GitHub Pages).
 * Mirrors src/lib/{availability,ranking,replacement,leave,roster}.ts using localStorage instead of PostgreSQL.
 * The production application is the Next.js app in this repository. */
"use strict";

const STORE_KEY = "srm-demo-v4"; // bump when demo seed data changes
const DAY = 86400000;
const IST = 330 * 60000;

// ---------- time ----------
const T = {
  todayStr: () => new Date(Date.now() + IST).toISOString().slice(0, 10),
  add: (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10),
  dow: (d) => new Date(d + "T00:00:00Z").getUTCDay(),
  mins: (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; },
  interval(date, st) {
    const s = T.mins(st.startTime); let e = T.mins(st.endTime); if (e <= s) e += 1440;
    const base = Date.parse(date + "T00:00:00Z") - IST;
    return { s: base + s * 60000, e: base + e * 60000 };
  },
  dayRange: (from, to) => ({ s: Date.parse(from + "T00:00:00Z") - IST, e: Date.parse(T.add(to, 1) + "T00:00:00Z") - IST }),
  local: (v) => Date.parse(v + ":00+05:30"),
  overlaps: (a, b, c, d) => a < d && c < b,
  fmtDate: (d) => d ? new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" }) : "—",
  fmtDT: (ms) => ms ? new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) : "—",
  WEEKDAYS: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

const PRIORITY_RULES = {
  LEAST_DUTIES: "Fewest replacement duties since reference date (0 duties first)",
  EARLIEST_LAST_DUTY: "Last replacement duty performed earliest (never performed first)",
  SAME_DEPARTMENT_FIRST: "Prefer employees from the requester's department",
};
const UNAV_LABEL = { MEETING: "Scheduled meeting", TRAINING: "Training programme", OFFICIAL_ASSIGNMENT: "Official assignment", PERSONAL: "Personal commitment", COMP_OFF: "Compensatory off", WEEKLY_OFF: "Weekly off", OTHER: "Unavailable" };
const SHIFT_REGIONS = ["WRLDC", "NLDC", "NRLDC", "SRLDC", "ERLDC", "NERLDC"];
const LEAVE_TYPES = ["Earned Leave", "Casual Leave", "Half Pay Leave", "Sick Leave", "Compensatory Off", "Special Leave", "Other"];

class UserError extends Error {}

// ---------- store ----------
let S;
let seq = 0;
const uid = (p) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }
function load() {
  try { S = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { S = null; }
  if (!S || !S.employees) { S = seed(); save(); }
  S.postings ||= [];
  S.settings.shiftRegions ||= SHIFT_REGIONS.slice();
}
function resetDemo() { S = seed(); save(); }
const emp = (id) => S.employees.find((e) => e.id === id);
const dept = (id) => S.depts.find((d) => d.id === id);
const shiftType = (id) => S.shiftTypes.find((s) => s.id === id);
const hasRole = (u, ...r) => u.roles.includes("ADMIN") || r.some((x) => u.roles.includes(x));
const withRole = (r) => S.employees.filter((e) => e.active && e.roles.includes(r)).map((e) => e.id);

function audit(e) {
  S.audit.push({ id: uid("al"), at: Date.now(), actorName: e.actor ? e.actor.name : "System", ...e, actor: undefined });
}
function notify(ids, n) {
  for (const userId of new Set(ids.filter(Boolean))) S.notifications.push({ id: uid("n"), userId, at: Date.now(), read: false, ...n });
}

// ---------- seed (same shape as prisma/seed.ts) ----------
function seed() {
  const s = { depts: [], employees: [], shiftTypes: [], assignments: [], leaves: [], unavail: [], requests: [], attempts: [], notifications: [], audit: [], holidays: [], delegations: [], settings: {} };
  const today = T.todayStr();
  s.settings = { referenceStartDate: T.add(today, -60), restPeriodHours: 12, approvalReminderHours: 4, approvalEscalationHours: 12, priorityRules: ["LEAST_DUTIES", "EARLIEST_LAST_DUTY"], countScheduledDuties: true, approverMode: "CANDIDATE_HOD", weeklyOffBlocksAvailability: true, holidaysBlockAvailability: false };
  for (const [code, name] of [["SO", "System Operation"], ["MO", "Market Operation"], ["SCADA", "SCADA & Communication"], ["IT", "Information Technology"], ["SL", "System Logistics"]]) s.depts.push({ id: "d_" + code, code, name, hodId: null });
  let n = 1;
  const mk = (o) => {
    const e = { id: "e" + n, empCode: "E" + String(n++).padStart(4, "0"), name: o.name, email: o.name.toLowerCase().replace(/[^a-z]+/g, ".") + "@wrldc.example", designation: o.designation, departmentId: "d_" + o.dept, roles: o.roles || ["EMPLOYEE"], eligibleWorking: o.working ?? true, eligibleInCharge: o.inCharge ?? false, weeklyOff: o.weeklyOff === undefined ? 0 : o.weeklyOff, active: true };
    s.employees.push(e); return e;
  };
  mk({ name: "System Administrator", dept: "IT", designation: "Manager (IT)", roles: ["ADMIN", "EMPLOYEE"], working: false });
  const hodNames = { SO: "Rajesh Kulkarni", MO: "Anita Deshpande", SCADA: "Vikram Joshi", IT: "Meera Iyer", SL: "Suresh Patil" };
  for (const code in hodNames) { const h = mk({ name: hodNames[code], dept: code, designation: "Chief Manager & HoD", roles: ["HOD", "EMPLOYEE"], working: false, inCharge: code === "SO" }); s.depts.find((d) => d.code === code).hodId = h.id; }
  // 4 teams on an 8-day cycle M M E E N N OFF OFF, offset 0/2/4/6 days → one team on each shift every day.
  const teamNames = [["Prakash Rao", "Amit Shah", "Neha Gupta", "Rohan Mehta"], ["Sunil Pawar", "Kavita Nair", "Arjun Singh", "Pooja Jain"], ["Deepak Verma", "Sneha Kulkarni", "Rahul Bhosale", "Isha Trivedi"], ["Manoj Tiwari", "Priya Menon", "Karan Malhotra", "Divya Reddy"]];
  const teamDept = ["SO", "SO", "MO", "SO"];
  const teams = teamNames.map(([ic, ...w], t) => ({ ic: mk({ name: ic, dept: teamDept[t], designation: "Senior Manager (Shift In-charge)", roles: ["SHIFT_INCHARGE", "EMPLOYEE"], inCharge: true, weeklyOff: null }).id, w: w.map((x) => mk({ name: x, dept: teamDept[t], designation: "Engineer (Shift)", weeklyOff: null }).id) }));
  const pool = [["Ganesh Kale", "MO", true], ["Shalini Pillai", "MO", false], ["Harish Bhat", "SCADA", false], ["Lata Mane", "SCADA", true], ["Omkar Sawant", "IT", false], ["Farah Khan", "SL", false], ["Tushar Ghosh", "SL", true], ["Varsha Naik", "SO", false], ["Yogesh Shinde", "SO", true], ["Bhavna Desai", "MO", false], ["Ashok Yadav", "SCADA", true], ["Swati Joshi", "SCADA", false], ["Nikhil Chavan", "SCADA", false], ["Ritu Saxena", "SCADA", false]].map(([name, d, ic]) => mk({ name, dept: d, designation: ic ? "Manager" : "Deputy Manager", inCharge: ic }).id);
  s.shiftTypes = [["M", "Morning", "08:30", "14:30"], ["E", "Evening", "14:30", "20:30"], ["N", "Night", "20:30", "08:30"]].map(([code, name, startTime, endTime], i) => ({ id: "s_" + code, code, name, startTime, endTime, requiredWorking: 3, requiredInCharge: 1, sortOrder: i }));
  s.rotation = { pattern: ["M", "M", "E", "E", "N", "N", "OFF", "OFF"], anchor: "2026-01-05", teams: teams.map((t, i) => ({ id: "team" + i, name: "Team " + "ABCD"[i], offsetDays: i * 2, members: [{ employeeId: t.ic, category: "IN_CHARGE" }, ...t.w.map((employeeId) => ({ employeeId, category: "WORKING" }))] })) };
  for (let d = T.add(today, -60); d <= T.add(today, 45); d = T.add(d, 1)) {
    for (const tm of s.rotation.teams) {
      const code = rotationCode(s.rotation.pattern, s.rotation.anchor, tm.offsetDays, d); if (code === "OFF") continue;
      const st = s.shiftTypes.find((x) => x.code === code); const iv = T.interval(d, st);
      const add = (employeeId, category) => s.assignments.push({ id: uid("a"), date: d, shiftTypeId: st.id, employeeId, category, status: "ACTIVE", s: iv.s, e: iv.e, isReplacement: false, originalEmployeeId: null, overrideReason: null });
      tm.members.forEach((m) => add(m.employeeId, m.category));
    }
  }
  let off = 3;
  for (const [pi, count] of [[0, 5], [1, 2], [2, 0], [3, 3], [4, 1], [5, 1], [7, 2]]) {
    for (let k = 0; k < count; k++) {
      const day = T.add(s.settings.referenceStartDate, off); off += 3;
      if (T.dow(day) === 0) continue;
      const tgt = s.assignments.find((a) => a.date === day && a.category === "WORKING" && a.status === "ACTIVE" && a.shiftTypeId === "s_E");
      if (!tgt) continue;
      tgt.status = "REPLACED";
      const r = { id: uid("a"), date: day, shiftTypeId: tgt.shiftTypeId, employeeId: pool[pi], category: "WORKING", status: "ACTIVE", s: tgt.s, e: tgt.e, isReplacement: true, originalEmployeeId: tgt.employeeId, overrideReason: null };
      s.assignments.push(r);
      const req = { id: uid("r"), assignmentId: tgt.id, category: "WORKING", requestedById: tgt.employeeId, leaveId: null, reason: "Personal reasons (historical)", status: "APPROVED", resultAssignmentId: r.id, createdAt: tgt.s - 2 * DAY, closedAt: tgt.s - DAY };
      s.requests.push(req);
      s.attempts.push({ id: uid("t"), requestId: req.id, iteration: 1, candidateId: pool[pi], approverId: s.depts.find((x) => x.id === s.employees.find((e) => e.id === pool[pi]).departmentId).hodId, status: "APPROVED", snapshot: null, remarks: null, createdAt: req.createdAt, decidedAt: req.closedAt });
    }
  }
  for (const y of [2026, 2027]) for (const [md, name] of [["01-26", "Republic Day"], ["08-15", "Independence Day"], ["10-02", "Gandhi Jayanti"], ["05-01", "Maharashtra Day"]]) s.holidays.push({ date: `${y}-${md}`, name });
  const at = (d, hm) => Date.parse(`${d}T${hm}:00+05:30`);
  s.unavail.push({ id: uid("u"), employeeId: pool[2], type: "TRAINING", s: at(T.add(today, 2), "09:00"), e: at(T.add(today, 4), "18:00"), note: "Protection course" });
  s.unavail.push({ id: uid("u"), employeeId: pool[4], type: "MEETING", s: at(T.add(today, 3), "10:00"), e: at(T.add(today, 3), "16:00"), note: "OCC meeting" });
  s.unavail.push({ id: uid("u"), employeeId: pool[6], type: "OFFICIAL_ASSIGNMENT", s: at(T.add(today, 1), "08:00"), e: at(T.add(today, 6), "20:00"), note: "Site visit" });
  s.leaves.push({ id: uid("l"), employeeId: teams[0].w[0], leaveType: "Earned Leave", startDate: T.add(today, 5), endDate: T.add(today, 7), reason: "Family function", status: "PENDING", approverId: s.depts[0].hodId, remarks: null, createdAt: Date.now(), decidedAt: null });
  s.currentUserId = null;
  return s;
}

function rotationCode(pattern, anchor, offsetDays, date) {
  const n = pattern.length; const di = Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(anchor + "T00:00:00Z")) / DAY);
  return pattern[(((di - offsetDays) % n) + n) % n];
}

// ---------- rotation admin (mirrors src/lib/rotation.ts) ----------
const OFF = "OFF";
function checkCoverage(pattern, teams, codes) {
  const problems = [];
  for (let i = 0; i < pattern.length; i++) {
    const d = T.add("2000-01-01", i); const on = {};
    for (const t of teams) { const c = rotationCode(pattern, "2000-01-01", t.offsetDays, d); if (c !== OFF) (on[c] = on[c] || []).push(t.name); }
    for (const code of codes) {
      const ts = on[code] || [];
      if (!ts.length) problems.push(`Cycle day ${i + 1}: no team on ${code}`);
      if (ts.length > 1) problems.push(`Cycle day ${i + 1}: ${ts.join(" & ")} both on ${code}`);
    }
  }
  return [...new Set(problems)];
}
const suggestedOffsets = (len, count) => Array.from({ length: count }, (_, i) => Math.round((i * len) / count));

function saveRotation(text, anchor, actor) {
  const pattern = String(text).toUpperCase().split(/[\s,]+/).filter(Boolean);
  if (pattern.length < 2 || pattern.length > 42) throw new UserError("The pattern needs 2–42 entries.");
  const codes = S.shiftTypes.map((t) => t.code);
  const bad = pattern.filter((c) => c !== OFF && !codes.includes(c));
  if (bad.length) throw new UserError(`Unknown shift code(s): ${[...new Set(bad)].join(", ")}. Use ${codes.join(", ")} or OFF.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor)) throw new UserError("Choose a cycle start date.");
  const before = `${S.rotation.pattern.join(" ")} from ${S.rotation.anchor}`;
  S.rotation.pattern = pattern; S.rotation.anchor = anchor;
  audit({ entity: "Rotation", entityId: "global", action: "UPDATED", actor, remarks: `${before} → ${pattern.join(" ")} from ${anchor}` });
  const problems = checkCoverage(pattern, S.rotation.teams, codes);
  return problems.length ? `Rotation saved — but the coverage check found ${problems.length} problem(s); adjust team offsets.` : "Rotation saved.";
}

function saveTeam({ id, name, offsetDays }, actor) {
  name = String(name || "").trim(); const off = Number(offsetDays);
  if (!name) throw new UserError("Team name is required.");
  if (!Number.isInteger(off) || off < 0 || off > 41) throw new UserError("Offset must be a whole number of days (0–41).");
  if (S.rotation.teams.some((t) => t.name.toLowerCase() === name.toLowerCase() && t.id !== id)) throw new UserError(`A team called ${name} already exists.`);
  if (id) {
    const t = S.rotation.teams.find((x) => x.id === id); if (!t) throw new UserError("Team not found.");
    audit({ entity: "ShiftTeam", entityId: id, action: "UPDATED", actor, remarks: `${t.name} (offset ${t.offsetDays}) → ${name} (offset ${off})` });
    Object.assign(t, { name, offsetDays: off });
    return `${name} saved.`;
  }
  const t = { id: uid("team"), name, offsetDays: off, members: [] };
  S.rotation.teams.push(t); S.rotation.teams.sort((a, b) => a.offsetDays - b.offsetDays);
  audit({ entity: "ShiftTeam", entityId: t.id, action: "CREATED", actor, remarks: `${name}, offset ${off}` });
  return `${name} created — now add its members.`;
}

function deleteTeam(id, actor) {
  const t = S.rotation.teams.find((x) => x.id === id); if (!t) throw new UserError("Team not found.");
  S.rotation.teams = S.rotation.teams.filter((x) => x.id !== id);
  audit({ entity: "ShiftTeam", entityId: id, action: "DELETED", actor, remarks: `${t.name} (${t.members.length} member(s)). Already published shifts are kept.` });
  return `${t.name} deleted. Shifts already published are unchanged.`;
}

function addTeamMember(teamId, employeeId, category, actor) {
  const t = S.rotation.teams.find((x) => x.id === teamId); const e = emp(employeeId);
  if (!t || !e) throw new UserError("Team or employee not found.");
  const other = S.rotation.teams.find((x) => x.members.some((m) => m.employeeId === employeeId));
  if (other) throw new UserError(`${e.name} is already in ${other.name}.`);
  if (category === "IN_CHARGE" && !e.eligibleInCharge) throw new UserError(`${e.name} is not eligible for Shift In-charge duty.`);
  if (category === "WORKING" && !e.eligibleWorking) throw new UserError(`${e.name} is not eligible for working-level duty.`);
  t.members.push({ employeeId, category });
  audit({ entity: "ShiftTeam", entityId: t.id, action: "MEMBER_ADDED", actor, subjectName: e.name, remarks: `${t.name} as ${category === "IN_CHARGE" ? "In-charge" : "Working"}` });
  return `${e.name} added to ${t.name}.`;
}

function removeTeamMember(teamId, employeeId, actor) {
  const t = S.rotation.teams.find((x) => x.id === teamId); if (!t) throw new UserError("Team not found.");
  t.members = t.members.filter((m) => m.employeeId !== employeeId);
  audit({ entity: "ShiftTeam", entityId: t.id, action: "MEMBER_REMOVED", actor, subjectName: emp(employeeId).name, remarks: t.name });
  return `${emp(employeeId).name} removed from ${t.name}. Shifts already published are unchanged.`;
}

/** Publishes the roster for [from, to] from the rotation. Idempotent; conflicting slots are skipped and reported. */
function generateRoster(from, to, actor) {
  if (!from || !to || to < from) throw new UserError("Choose a valid period (To must be on or after From).");
  if ((Date.parse(to) - Date.parse(from)) / DAY > 400) throw new UserError("Generate at most ~13 months at a time.");
  if (!S.rotation.teams.length) throw new UserError("No shift teams defined.");
  let created = 0; const skipped = []; const touched = new Set();
  for (let d = from; d <= to; d = T.add(d, 1)) {
    for (const tm of S.rotation.teams) {
      const code = rotationCode(S.rotation.pattern, S.rotation.anchor, tm.offsetDays, d); if (code === OFF) continue;
      const st = S.shiftTypes.find((x) => x.code === code); const iv = T.interval(d, st);
      for (const m of tm.members) {
        const e = emp(m.employeeId); if (!e || !e.active) continue;
        if (S.assignments.some((a) => a.employeeId === m.employeeId && a.date === d && a.shiftTypeId === st.id && (a.status === "ACTIVE" || a.status === "REPLACED"))) continue;
        const problems = conflictsFor(m.employeeId, { date: d, s: iv.s, e: iv.e });
        if (problems.length) { skipped.push(`${T.fmtDate(d)} ${code} ${e.name}: ${problems[0]}`); continue; }
        S.assignments.push({ id: uid("a"), date: d, shiftTypeId: st.id, employeeId: m.employeeId, category: m.category, status: "ACTIVE", s: iv.s, e: iv.e, isReplacement: false, originalEmployeeId: null, overrideReason: null });
        touched.add(m.employeeId); created++;
      }
    }
  }
  audit({ entity: "Roster", entityId: `${from}..${to}`, action: "GENERATED_FROM_ROTATION", actor, remarks: `Pattern ${S.rotation.pattern.join(" ")}; ${created} created, ${skipped.length} skipped.` });
  if (touched.size) notify([...touched], { kind: "ROSTER_CHANGED", title: "Shift roster published", body: `Your shifts from ${T.fmtDate(from)} to ${T.fmtDate(to)} have been published.`, link: "#/roster?view=month" });
  S.lastGeneration = { from, to, created, skipped: skipped.slice(0, 200), at: Date.now() };
  return `Roster generated for ${T.fmtDate(from)} – ${T.fmtDate(to)}: ${created} shift(s) created${skipped.length ? `, ${skipped.length} skipped (see list below)` : ""}.`;
}

// ---------- approver ----------
function resolveApprover(deptId, excludeId) {
  const today = T.todayStr();
  const del = S.delegations.filter((d) => d.departmentId === deptId && d.startDate <= today && d.endDate >= today).pop();
  const d = dept(deptId);
  const opts = [del && del.delegateId, d && d.hodId].filter((x) => x && x !== excludeId);
  if (opts.length) return opts[0];
  const a = S.employees.find((e) => e.active && e.roles.includes("ADMIN") && e.id !== excludeId);
  if (!a) throw new UserError("No approving authority configured");
  return a.id;
}

// ---------- availability + ranking ----------
function evaluate(slot, { excludeIds = [], ignoreReq, onlyIds } = {}) {
  const st = S.settings; const rest = st.restPeriodHours * 3600000; const now = Date.now();
  const ws = slot.s - rest, we = slot.e + rest;
  const refStart = T.dayRange(st.referenceStartDate, st.referenceStartDate).s;
  const hol = st.holidaysBlockAvailability && S.holidays.find((h) => h.date === slot.date);
  return S.employees
    .filter((e) => e.active && (slot.category === "IN_CHARGE" ? e.eligibleInCharge : e.eligibleWorking) && !excludeIds.includes(e.id) && (!onlyIds || onlyIds.includes(e.id)))
    .sort((a, b) => a.empCode.localeCompare(b.empCode))
    .map((e) => {
      const reasons = [];
      for (const l of S.leaves) if (l.employeeId === e.id && l.status === "APPROVED") { const iv = T.dayRange(l.startDate, l.endDate); if (T.overlaps(iv.s, iv.e, slot.s, slot.e)) reasons.push(`On approved leave (${l.leaveType})`); }
      for (const u of S.unavail) if (u.employeeId === e.id && T.overlaps(u.s, u.e, slot.s, slot.e)) reasons.push(`${UNAV_LABEL[u.type]}${u.note ? ": " + u.note : ""}`);
      for (const a of S.assignments) if (a.employeeId === e.id && a.status === "ACTIVE" && a.s < we && a.e > ws) reasons.push(T.overlaps(a.s, a.e, slot.s, slot.e) ? `Already assigned to ${shiftType(a.shiftTypeId).name} shift` : `Rest period: ${shiftType(a.shiftTypeId).name} shift within ${st.restPeriodHours}h`);
      let openProposals = 0;
      for (const t of S.attempts) if (t.candidateId === e.id && t.status === "PENDING" && t.requestId !== ignoreReq) {
        openProposals++;
        const a = S.assignments.find((x) => x.id === S.requests.find((r) => r.id === t.requestId).assignmentId);
        if (a.s < we && a.e > ws) reasons.push("Already proposed for another overlapping replacement");
      }
      if (st.weeklyOffBlocksAvailability && e.weeklyOff === T.dow(slot.date)) reasons.push(`Weekly off (${T.WEEKDAYS[e.weeklyOff]})`);
      if (hol) reasons.push(`Public holiday: ${hol.name}`);
      const duties = S.assignments.filter((a) => a.employeeId === e.id && a.isReplacement && a.status === "ACTIVE" && a.s >= refStart && (st.countScheduledDuties || a.e <= now));
      const last = duties.reduce((m, a) => Math.max(m, a.e), 0) || null;
      return { id: e.id, empCode: e.empCode, name: e.name, departmentId: e.departmentId, department: dept(e.departmentId).name, dutyCount: duties.length + (st.countScheduledDuties ? openProposals : 0), lastDutyAt: last, available: reasons.length === 0, reasons: [...new Set(reasons)] };
    });
}

function rankCandidates(list, rules, reqDept) {
  const cmp = {
    LEAST_DUTIES: (a, b) => a.dutyCount - b.dutyCount,
    EARLIEST_LAST_DUTY: (a, b) => (a.lastDutyAt ?? -Infinity) - (b.lastDutyAt ?? -Infinity) || 0,
    SAME_DEPARTMENT_FIRST: (a, b) => Number(b.departmentId === reqDept) - Number(a.departmentId === reqDept),
  };
  return [...list].sort((a, b) => { for (const r of rules) { const d = cmp[r](a, b); if (d && !Number.isNaN(d)) return d; } return a.empCode.localeCompare(b.empCode); });
}

function conflictsFor(employeeId, slot, ignoreId) {
  const st = S.settings; const rest = st.restPeriodHours * 3600000;
  const out = S.assignments.filter((a) => a.employeeId === employeeId && a.status === "ACTIVE" && a.id !== ignoreId && a.s < slot.e + rest && a.e > slot.s - rest)
    .map((a) => T.overlaps(a.s, a.e, slot.s, slot.e) ? `Overlaps existing ${shiftType(a.shiftTypeId).name} shift` : `Violates ${st.restPeriodHours}h rest period (${shiftType(a.shiftTypeId).name} shift)`);
  if (S.leaves.some((l) => l.employeeId === employeeId && l.status === "APPROVED" && l.startDate <= slot.date && l.endDate >= slot.date)) out.push("Employee is on approved leave");
  const u = S.unavail.find((x) => x.employeeId === employeeId && T.overlaps(x.s, x.e, slot.s, slot.e));
  if (u) out.push(`Employee marked unavailable (${UNAV_LABEL[u.type]})`);
  return out;
}

// ---------- replacement workflow ----------
const describe = (a) => `${shiftType(a.shiftTypeId).name} shift on ${T.fmtDate(a.date)}`;

function createRequest({ assignmentId, reason, actor, leaveId }) {
  const a = S.assignments.find((x) => x.id === assignmentId);
  if (!a || a.status !== "ACTIVE") throw new UserError("Shift assignment not found or no longer active.");
  if (a.employeeId !== actor.id && !actor.roles.includes("ADMIN") && !leaveId) throw new UserError("You can only request replacement for your own shifts.");
  if (a.s <= Date.now()) throw new UserError("This shift has already started.");
  const open = S.requests.find((r) => r.assignmentId === a.id && r.status === "PENDING_APPROVAL");
  if (open) return open.id;
  if (!reason.trim()) throw new UserError("A reason is required.");
  const r = { id: uid("r"), assignmentId: a.id, category: a.category, requestedById: a.employeeId, leaveId: leaveId || null, reason: reason.trim(), status: "PENDING_APPROVAL", resultAssignmentId: null, createdAt: Date.now(), closedAt: null };
  S.requests.push(r);
  audit({ entity: "ReplacementRequest", entityId: r.id, action: "CREATED", actor, newStatus: "PENDING_APPROVAL", remarks: reason });
  notify([...withRole("SHIFT_INCHARGE"), a.employeeId], { kind: "REPLACEMENT_REQUESTED", title: "Shift replacement requested", body: `Replacement requested for ${describe(a)}. Reason: ${reason}`, link: `#/replacement/${r.id}` });
  proposeNext(r.id, actor);
  return r.id;
}

function proposeNext(reqId, actor) {
  const r = S.requests.find((x) => x.id === reqId);
  if (!r || r.status !== "PENDING_APPROVAL") return;
  const atts = S.attempts.filter((t) => t.requestId === r.id);
  if (atts.some((t) => t.status === "PENDING")) return;
  const a = S.assignments.find((x) => x.id === r.assignmentId);
  const requester = emp(r.requestedById);
  const evals = evaluate({ date: a.date, s: a.s, e: a.e, category: a.category }, { excludeIds: [a.employeeId, ...atts.map((t) => t.candidateId)], ignoreReq: r.id });
  const ranked = rankCandidates(evals.filter((x) => x.available), S.settings.priorityRules, requester.departmentId);
  const snapshot = { rules: S.settings.priorityRules, generatedAt: Date.now(), ranked: ranked.map((x, i) => ({ rank: i + 1, id: x.id, empCode: x.empCode, name: x.name, department: x.department, dutyCount: x.dutyCount, lastDutyAt: x.lastDutyAt })), unavailable: evals.filter((x) => !x.available).map((x) => ({ id: x.id, name: x.name, department: x.department, reasons: x.reasons })) };
  if (!ranked.length) {
    r.status = "EXHAUSTED"; r.closedAt = Date.now(); r.finalSnapshot = snapshot;
    audit({ entity: "ReplacementRequest", entityId: r.id, action: "EXHAUSTED", actor, previousStatus: "PENDING_APPROVAL", newStatus: "EXHAUSTED", remarks: `No eligible and available employee left after ${atts.length} attempt(s).` });
    notify([r.requestedById, ...withRole("SHIFT_INCHARGE"), ...withRole("ADMIN")], { kind: "NO_REPLACEMENT_AVAILABLE", title: "No eligible replacement available", body: `All eligible alternatives are exhausted for ${describe(a)}. The shift is VACANT.`, link: `#/replacement/${r.id}` });
    return;
  }
  const pick = ranked[0];
  const approverId = resolveApprover(S.settings.approverMode === "REQUESTER_HOD" ? requester.departmentId : pick.departmentId, pick.id);
  const t = { id: uid("t"), requestId: r.id, iteration: atts.length + 1, candidateId: pick.id, approverId, status: "PENDING", snapshot, remarks: null, createdAt: Date.now(), decidedAt: null };
  S.attempts.push(t);
  audit({ entity: "ReplacementRequest", entityId: r.id, action: "CANDIDATE_PROPOSED", actor, subjectName: pick.name, newStatus: "PENDING", remarks: `Iteration ${t.iteration}: ${pick.name} (${pick.empCode}) — ${pick.dutyCount} duties since reference date; awaiting approval.` });
  const what = describe(a);
  notify([approverId], { kind: "APPROVAL_PENDING", title: "Replacement approval pending", body: `${pick.name} is proposed to replace ${emp(a.employeeId).name} for ${what}.`, link: `#/replacement/${r.id}` });
  notify([pick.id], { kind: "REPLACEMENT_PROPOSED", title: "You have been proposed as a shift replacement", body: `You are proposed for ${what}, pending HoD approval.`, link: `#/replacement/${r.id}` });
  notify([r.requestedById], { kind: "REPLACEMENT_PROPOSED", title: "Replacement candidate proposed", body: `${pick.name} has been proposed for ${what}; awaiting approval.`, link: `#/replacement/${r.id}` });
}

function decideAttempt({ attemptId, approve, remarks, actor }) {
  const t = S.attempts.find((x) => x.id === attemptId);
  if (!t || t.status !== "PENDING") throw new UserError("This approval has already been decided.");
  if (t.approverId !== actor.id && !actor.roles.includes("ADMIN")) throw new UserError("You are not the approving authority for this request.");
  const r = S.requests.find((x) => x.id === t.requestId); const a = S.assignments.find((x) => x.id === r.assignmentId); const cand = emp(t.candidateId);
  remarks = remarks.trim();
  if (!approve) {
    if (!remarks) throw new UserError("Remarks are mandatory when rejecting.");
    Object.assign(t, { status: "REJECTED", remarks, decidedAt: Date.now() });
    audit({ entity: "ReplacementRequest", entityId: r.id, action: "CANDIDATE_REJECTED", actor, subjectName: cand.name, previousStatus: "PENDING", newStatus: "REJECTED", remarks });
    notify([r.requestedById, t.candidateId], { kind: "REPLACEMENT_REJECTED", title: "Proposed replacement rejected", body: `${cand.name} was not approved for ${describe(a)}. The next eligible employee is being considered.`, link: `#/replacement/${r.id}` });
    proposeNext(r.id, actor);
    return "Rejected. The next eligible employee has been proposed (if any).";
  }
  const [chk] = evaluate({ date: a.date, s: a.s, e: a.e, category: a.category }, { onlyIds: [t.candidateId], ignoreReq: r.id });
  if (!chk || !chk.available) {
    const why = chk ? chk.reasons.join("; ") : "not eligible";
    Object.assign(t, { status: "WITHDRAWN", remarks: "No longer available: " + why, decidedAt: Date.now() });
    audit({ entity: "ReplacementRequest", entityId: r.id, action: "CANDIDATE_WITHDRAWN", actor, subjectName: cand.name, previousStatus: "PENDING", newStatus: "WITHDRAWN", remarks: why });
    proposeNext(r.id, actor);
    throw new UserError(`${cand.name} is no longer available (${why}). The next eligible employee has been proposed.`);
  }
  Object.assign(t, { status: "APPROVED", remarks: remarks || null, decidedAt: Date.now() });
  a.status = "REPLACED";
  const n = { id: uid("a"), date: a.date, shiftTypeId: a.shiftTypeId, employeeId: t.candidateId, category: a.category, status: "ACTIVE", s: a.s, e: a.e, isReplacement: true, originalEmployeeId: a.employeeId, overrideReason: null };
  S.assignments.push(n);
  Object.assign(r, { status: "APPROVED", resultAssignmentId: n.id, closedAt: Date.now() });
  audit({ entity: "ReplacementRequest", entityId: r.id, action: "APPROVED", actor, subjectName: cand.name, previousStatus: "PENDING_APPROVAL", newStatus: "APPROVED", remarks });
  audit({ entity: "ShiftAssignment", entityId: a.id, action: "REPLACED", actor, subjectName: emp(a.employeeId).name, previousStatus: "ACTIVE", newStatus: "REPLACED", remarks: `Replaced by ${cand.name}` });
  notify([r.requestedById, a.employeeId, t.candidateId], { kind: "REPLACEMENT_APPROVED", title: "Shift replacement approved", body: `${cand.name} will perform the ${describe(a)} in place of ${emp(a.employeeId).name}.`, link: `#/replacement/${r.id}` });
  notify(withRole("SHIFT_INCHARGE"), { kind: "ROSTER_CHANGED", title: "Shift roster revised", body: `${describe(a)}: ${emp(a.employeeId).name} → ${cand.name}.`, link: `#/roster?view=day&date=${a.date}` });
  return "Replacement approved; roster updated.";
}

function cancelRequest(reqId, actor, remarks) {
  const r = S.requests.find((x) => x.id === reqId);
  if (!r || r.status !== "PENDING_APPROVAL") throw new UserError("Only open requests can be cancelled.");
  if (!remarks.trim()) throw new UserError("A reason is required.");
  S.attempts.filter((t) => t.requestId === reqId && t.status === "PENDING").forEach((t) => Object.assign(t, { status: "WITHDRAWN", remarks: "Request cancelled", decidedAt: Date.now() }));
  Object.assign(r, { status: "CANCELLED", closedAt: Date.now() });
  audit({ entity: "ReplacementRequest", entityId: reqId, action: "CANCELLED", actor, previousStatus: "PENDING_APPROVAL", newStatus: "CANCELLED", remarks });
  return "Request cancelled.";
}

// ---------- leave ----------
function applyLeave({ actor, leaveType, from, to, reason }) {
  if (!from || !to) throw new UserError("Dates are required.");
  if (to < from) throw new UserError("End date must be on or after the start date.");
  if (!reason.trim()) throw new UserError("Reason is required.");
  const clash = S.leaves.find((l) => l.employeeId === actor.id && ["PENDING", "APPROVED"].includes(l.status) && l.startDate <= to && l.endDate >= from);
  if (clash) throw new UserError(`Overlaps an existing ${clash.status.toLowerCase()} leave.`);
  const approverId = resolveApprover(actor.departmentId, actor.id);
  const l = { id: uid("l"), employeeId: actor.id, leaveType, startDate: from, endDate: to, reason: reason.trim(), status: "PENDING", approverId, remarks: null, createdAt: Date.now(), decidedAt: null };
  S.leaves.push(l);
  audit({ entity: "LeaveRequest", entityId: l.id, action: "SUBMITTED", actor, subjectName: actor.name, newStatus: "PENDING", remarks: reason });
  const shifts = S.assignments.filter((a) => a.employeeId === actor.id && a.status === "ACTIVE" && a.date >= from && a.date <= to).length;
  notify([approverId], { kind: "LEAVE_SUBMITTED", title: "Leave application pending approval", body: `${actor.name} applied for ${leaveType} from ${T.fmtDate(from)} to ${T.fmtDate(to)}.${shifts ? ` ${shifts} rostered shift(s) will need replacement.` : ""}`, link: "#/approvals" });
  return `Leave application submitted and forwarded to ${emp(approverId).name}.`;
}

function decideLeave({ leaveId, approve, remarks, actor }) {
  const l = S.leaves.find((x) => x.id === leaveId);
  if (!l || l.status !== "PENDING") throw new UserError("Leave application not found or already decided.");
  if (l.approverId !== actor.id && !actor.roles.includes("ADMIN")) throw new UserError("You are not the approving authority for this application.");
  if (!approve && !remarks.trim()) throw new UserError("Remarks are mandatory when rejecting.");
  const status = approve ? "APPROVED" : "REJECTED";
  Object.assign(l, { status, remarks: remarks.trim() || null, decidedAt: Date.now(), approverId: actor.id });
  const e = emp(l.employeeId);
  audit({ entity: "LeaveRequest", entityId: l.id, action: status, actor, subjectName: e.name, previousStatus: "PENDING", newStatus: status, remarks });
  notify([l.employeeId], { kind: approve ? "LEAVE_APPROVED" : "LEAVE_REJECTED", title: `Leave ${status.toLowerCase()}`, body: `Your ${l.leaveType} from ${T.fmtDate(l.startDate)} to ${T.fmtDate(l.endDate)} was ${status.toLowerCase()}.`, link: "#/leave" });
  if (!approve) return "Leave rejected.";
  const iv = T.dayRange(l.startDate, l.endDate);
  for (const t of S.attempts.filter((x) => x.candidateId === l.employeeId && x.status === "PENDING")) {
    const a = S.assignments.find((x) => x.id === S.requests.find((r) => r.id === t.requestId).assignmentId);
    if (!T.overlaps(a.s, a.e, iv.s, iv.e)) continue;
    Object.assign(t, { status: "WITHDRAWN", remarks: `${e.name} is on approved leave`, decidedAt: Date.now() });
    audit({ entity: "ReplacementRequest", entityId: t.requestId, action: "CANDIDATE_WITHDRAWN", actor, previousStatus: "PENDING", newStatus: "WITHDRAWN", remarks: `${e.name} is on approved leave` });
    proposeNext(t.requestId, actor);
  }
  const affected = S.assignments.filter((a) => a.employeeId === l.employeeId && a.status === "ACTIVE" && a.date >= l.startDate && a.date <= l.endDate && a.s > Date.now()).sort((x, y) => x.s - y.s);
  for (const a of affected) createRequest({ assignmentId: a.id, reason: `Approved ${l.leaveType} (${T.fmtDate(l.startDate)} – ${T.fmtDate(l.endDate)})`, actor, leaveId: l.id });
  return `Leave approved.${affected.length ? ` ${affected.length} shift replacement request(s) initiated automatically.` : ""}`;
}

function cancelLeave(id, actor) {
  const l = S.leaves.find((x) => x.id === id);
  if (!l || l.employeeId !== actor.id) throw new UserError("Not found.");
  if (l.status !== "PENDING" && !(l.status === "APPROVED" && l.startDate > T.todayStr())) throw new UserError("Only pending or not-yet-started approved leave can be cancelled.");
  audit({ entity: "LeaveRequest", entityId: id, action: "CANCELLED", actor, previousStatus: l.status, newStatus: "CANCELLED" });
  l.status = "CANCELLED";
  return "Leave cancelled.";
}

// ---------- roster ----------
function addAssignment({ date, shiftTypeId, employeeId, category, overrideReason, actor }) {
  const st = shiftType(shiftTypeId); const e = emp(employeeId);
  const iv = T.interval(date, st);
  const problems = conflictsFor(e.id, { date, s: iv.s, e: iv.e });
  if (category === "IN_CHARGE" && !e.eligibleInCharge) problems.push("Not eligible for Shift In-charge duty");
  if (category === "WORKING" && !e.eligibleWorking) problems.push("Not eligible for working-level shift duty");
  if (problems.some((p) => p.startsWith("Overlaps"))) throw new UserError(`Cannot assign: ${problems.join("; ")}. Overlapping shifts are never allowed.`);
  if (problems.length && !overrideReason.trim()) throw new UserError(`Conflicts: ${problems.join("; ")}. Provide an override justification to proceed.`);
  const a = { id: uid("a"), date, shiftTypeId, employeeId, category, status: "ACTIVE", s: iv.s, e: iv.e, isReplacement: false, originalEmployeeId: null, overrideReason: problems.length ? overrideReason.trim() : null };
  S.assignments.push(a);
  audit({ entity: "ShiftAssignment", entityId: a.id, action: problems.length ? "ASSIGNED_WITH_OVERRIDE" : "ASSIGNED", actor, subjectName: e.name, newStatus: "ACTIVE", remarks: problems.length ? `Override: ${overrideReason}. Conflicts: ${problems.join("; ")}` : null });
  notify([e.id], { kind: "ROSTER_CHANGED", title: "Shift assigned", body: `You are rostered for ${st.name} shift on ${T.fmtDate(date)}.`, link: "#/roster" });
  return "Assignment added.";
}

function cancelAssignment(id, reason, actor) {
  if (!reason.trim()) throw new UserError("Justification is mandatory for manual roster changes.");
  const a = S.assignments.find((x) => x.id === id);
  if (!a || a.status !== "ACTIVE") throw new UserError("Assignment not found or not active.");
  a.status = "CANCELLED"; a.overrideReason = reason;
  for (const r of S.requests.filter((x) => x.assignmentId === id && x.status === "PENDING_APPROVAL")) {
    S.attempts.filter((t) => t.requestId === r.id && t.status === "PENDING").forEach((t) => Object.assign(t, { status: "WITHDRAWN", remarks: "Shift assignment cancelled", decidedAt: Date.now() }));
    Object.assign(r, { status: "CANCELLED", closedAt: Date.now() });
  }
  audit({ entity: "ShiftAssignment", entityId: id, action: "MANUAL_CANCEL", actor, subjectName: emp(a.employeeId).name, previousStatus: "ACTIVE", newStatus: "CANCELLED", remarks: reason });
  notify([a.employeeId, ...withRole("SHIFT_INCHARGE")], { kind: "ROSTER_CHANGED", title: "Shift assignment removed", body: `${emp(a.employeeId).name}'s ${describe(a)} was removed. Justification: ${reason}`, link: `#/roster?view=day&date=${a.date}` });
  return "Assignment removed.";
}

function coverage(from, to) {
  const out = [];
  for (let d = from; d <= to; d = T.add(d, 1)) for (const st of S.shiftTypes) {
    const here = S.assignments.filter((a) => a.date === d && a.shiftTypeId === st.id && a.status === "ACTIVE");
    const w = here.filter((a) => a.category === "WORKING").length, ic = here.filter((a) => a.category === "IN_CHARGE").length;
    out.push({ date: d, shift: st, working: w, inCharge: ic, shortWorking: Math.max(0, st.requiredWorking - w), shortInCharge: Math.max(0, st.requiredInCharge - ic) });
  }
  return out;
}

/** Simulates the scheduled job at a future time (demo only). */
function simulateTimeouts(hoursAhead) {
  const now = Date.now() + hoursAhead * 3600000; const st = S.settings; let reminded = 0, escalated = 0;
  for (const t of S.attempts.filter((x) => x.status === "PENDING")) {
    const since = t.escalatedAt || t.createdAt;
    if (now - since >= st.approvalEscalationHours * 3600000) {
      const today = T.todayStr(); const cand = emp(t.candidateId);
      const del = S.delegations.find((d) => d.departmentId === cand.departmentId && d.startDate <= today && d.endDate >= today && d.delegateId !== t.approverId);
      const target = del ? del.delegateId : (S.employees.find((e) => e.roles.includes("ADMIN") && e.id !== t.approverId) || {}).id;
      if (target) {
        notify([target, t.approverId], { kind: "APPROVAL_ESCALATED", title: "Replacement approval escalated", body: `Approval for ${cand.name} was not actioned within ${st.approvalEscalationHours}h and has been escalated to ${emp(target).name}.`, link: `#/replacement/${t.requestId}` });
        audit({ entity: "ReplacementRequest", entityId: t.requestId, action: "APPROVAL_ESCALATED", remarks: `${emp(t.approverId).name} → ${emp(target).name}` });
        Object.assign(t, { approverId: target, escalatedAt: now, reminderSentAt: null }); escalated++; continue;
      }
    }
    if (now - since >= st.approvalReminderHours * 3600000 && !t.reminderSentAt) {
      t.reminderSentAt = now; reminded++;
      notify([t.approverId], { kind: "APPROVAL_REMINDER", title: "Reminder: replacement approval pending", body: `${emp(t.candidateId).name} is awaiting your approval.`, link: `#/replacement/${t.requestId}` });
    }
  }
  return `Simulated +${hoursAhead}h: ${reminded} reminder(s), ${escalated} escalation(s).`;
}

// ---------- shift duty (region postings) ----------
const overlapDays = (s, e, from, to) => { const a = s > from ? s : from, b = e < to ? e : to; return b < a ? 0 : Math.round((Date.parse(b) - Date.parse(a)) / DAY) + 1; };

function addPosting({ actor, employeeId, region, from, to, purpose }) {
  if (!from || !to) throw new UserError("Dates are required.");
  if (to < from) throw new UserError("To date must be on or after the from date.");
  if (!S.settings.shiftRegions.includes(region)) throw new UserError("Choose a region from the list.");
  const self = !employeeId || employeeId === actor.id;
  if (!self && !hasRole(actor, "HOD", "SHIFT_INCHARGE")) throw new UserError("You can only enter shift duty for yourself.");
  const e = emp(self ? actor.id : employeeId);
  const clash = S.postings.find((p) => p.employeeId === e.id && ["PENDING", "APPROVED"].includes(p.status) && p.startDate <= to && p.endDate >= from);
  if (clash) throw new UserError(`${e.name} already has a ${clash.status.toLowerCase()} posting at ${clash.region} (${T.fmtDate(clash.startDate)} – ${T.fmtDate(clash.endDate)}).`);
  const approverId = resolveApprover(e.departmentId, e.id);
  const auto = approverId === actor.id;
  const p = { id: uid("p"), employeeId: e.id, region, startDate: from, endDate: to, purpose: (purpose || "").trim() || null, status: auto ? "APPROVED" : "PENDING", approverId, remarks: auto ? "Entered by approving authority" : null, decidedAt: auto ? Date.now() : null, createdById: actor.id, createdAt: Date.now() };
  S.postings.push(p);
  const n = overlapDays(from, to, from, to);
  const what = `${region} shift duty, ${T.fmtDate(from)} – ${T.fmtDate(to)} (${n} day${n === 1 ? "" : "s"})`;
  audit({ entity: "ShiftPosting", entityId: p.id, action: auto ? "APPROVED" : "SUBMITTED", actor, subjectName: e.name, newStatus: p.status, remarks: what });
  if (auto) { notify([e.id], { kind: "POSTING_DECIDED", title: "Shift duty recorded", body: `${what} was recorded and approved by ${actor.name}.`, link: "#/shift-duty" }); return "Shift duty recorded and approved."; }
  notify([approverId], { kind: "POSTING_SUBMITTED", title: "Shift duty pending approval", body: `${e.name}: ${what}.${self ? "" : ` Entered by ${actor.name}.`}`, link: "#/approvals" });
  return `Shift duty entered and sent to ${emp(approverId).name} for approval.`;
}

function decidePosting({ id, approve, remarks, actor }) {
  const p = S.postings.find((x) => x.id === id);
  if (!p || p.status !== "PENDING") throw new UserError("Shift duty entry not found or already decided.");
  if (p.approverId !== actor.id && !actor.roles.includes("ADMIN")) throw new UserError("You are not the approving authority for this entry.");
  if (!approve && !remarks.trim()) throw new UserError("Remarks are mandatory when rejecting.");
  const status = approve ? "APPROVED" : "REJECTED"; const e = emp(p.employeeId);
  Object.assign(p, { status, remarks: remarks.trim() || null, decidedAt: Date.now(), approverId: actor.id });
  audit({ entity: "ShiftPosting", entityId: p.id, action: status, actor, subjectName: e.name, previousStatus: "PENDING", newStatus: status, remarks });
  notify([p.employeeId, p.createdById], { kind: "POSTING_DECIDED", title: `Shift duty ${status.toLowerCase()}`, body: `${e.name}: ${p.region} shift duty ${T.fmtDate(p.startDate)} – ${T.fmtDate(p.endDate)} was ${status.toLowerCase()} by ${actor.name}.`, link: "#/shift-duty" });
  return `Shift duty ${status.toLowerCase()}.`;
}

function cancelPosting(id, actor) {
  const p = S.postings.find((x) => x.id === id);
  if (!p || (p.employeeId !== actor.id && p.createdById !== actor.id && !actor.roles.includes("ADMIN"))) throw new UserError("Shift duty entry not found.");
  if (p.status !== "PENDING" && !(p.status === "APPROVED" && p.startDate > T.todayStr())) throw new UserError("Only pending entries or approved postings that have not started can be cancelled.");
  const prev = p.status; p.status = "CANCELLED";
  audit({ entity: "ShiftPosting", entityId: p.id, action: "CANCELLED", actor, subjectName: emp(p.employeeId).name, previousStatus: prev, newStatus: "CANCELLED" });
  return "Shift duty entry cancelled.";
}

function saveRegions(text, actor) {
  const regions = [...new Set(String(text).split(/[\n,]/).map((x) => x.trim()).filter(Boolean))];
  if (!regions.length) throw new UserError("Enter at least one region.");
  audit({ entity: "Settings", entityId: "shiftRegions", action: "UPDATED", actor, remarks: `${S.settings.shiftRegions.join(", ")} → ${regions.join(", ")}` });
  S.settings.shiftRegions = regions;
  return "Regions saved.";
}

/** Days in shift per executive: approved region postings + shifts rostered in the app; total counts each day once. */
function shiftDaySummary(from, to, employeeId) {
  const rows = S.employees.filter((e) => e.active && (!employeeId || e.id === employeeId)).map((e) => ({ e, regionDays: {}, posting: 0, pending: 0, rostered: {}, dates: new Set() }));
  const by = new Map(rows.map((r) => [r.e.id, r]));
  for (const p of S.postings) {
    const r = by.get(p.employeeId); if (!r || !["APPROVED", "PENDING"].includes(p.status)) continue;
    const n = overlapDays(p.startDate, p.endDate, from, to); if (!n) continue;
    if (p.status === "PENDING") { r.pending += n; continue; }
    r.posting += n; r.regionDays[p.region] = (r.regionDays[p.region] || 0) + n;
    const s0 = p.startDate > from ? p.startDate : from; for (let i = 0; i < n; i++) r.dates.add(T.add(s0, i));
  }
  for (const a of S.assignments) {
    const r = by.get(a.employeeId); if (!r || a.status !== "ACTIVE" || a.date < from || a.date > to) continue;
    const c = shiftType(a.shiftTypeId).code; r.rostered[c] = (r.rostered[c] || 0) + 1; r.dates.add(a.date);
  }
  return rows.map((r) => ({ ...r, total: r.dates.size }));
}
