# Regional Shift Roster — Leave & Shift Replacement Management (WRLDC)

A web application for employee leave, shift rostering and **automated, fair shift replacement** with an HoD approval workflow.

**Stack:** Next.js 15 (App Router, TypeScript, server actions) · PostgreSQL · Prisma · Tailwind CSS · lucide icons · sonner toasts · ExcelJS / PDFKit exports.

**UI:** same look and shell as the FTC Communication Portal (Grid-India branding, light-blue collapsible sidebar, gradient-accented fixed header, navy/saffron sign-in page, GovLoader).

## What it does

| Area | Implemented |
|---|---|
| Roles | Employee, HoD, Shift In-charge, Administrator (role-based access; an employee can hold several roles) |
| Leave | Apply → auto-routed to the HoD (or active delegate) → approve/reject with mandatory rejection remarks → notifications → history. **Approving leave automatically raises replacement requests for every rostered shift in the leave period** and withdraws the employee from any pending replacement proposals. |
| Availability | Employees record meetings, training, official assignments, personal commitments, comp-offs and ad-hoc weekly offs (IST date-time ranges). |
| Replacement engine | Category I (working level) / Category II (shift in-charge) eligibility set per employee, independent of department. Mandatory checks: eligibility, approved leave, recorded unavailability, existing shifts, **minimum rest period**, fixed weekly off, holidays (optional), and already being proposed for an overlapping shift. Candidates are ranked by configurable priority rules and the top one is proposed to the approving HoD. **On rejection the next candidate is proposed automatically**, and rejected employees are excluded for that shift until the list runs out. Availability is checked again at approval time. |
| Transparency | Each request shows the full ranked list used at every iteration, the duty counts, the eligible-but-unavailable employees **with reasons**, and its own audit trail. |
| Roster | Day / week / month / year views. Filter by department, employee and category. In-charges shown in bold, replacement duties marked, original (replaced) assignments struck through. Coverage row and shortage detection per shift against the staffing requirements in the shift master. Overlapping assignments are always blocked. A rest-period or eligibility conflict needs a **mandatory override justification**. Admins can manually reassign a shift with a justification. |
| Rotation | Shift teams follow a configurable cycle (default **M M E E N N OFF OFF**, 8 days). Each team has an offset; 4 teams 2 days apart put exactly one team on every shift every day. The admin page shows the next two cycles, checks coverage (gaps or double-booked shifts), checks team strength against staffing requirements, and **generates or publishes the roster** for any period. Re-running is safe; slots blocked by leave or rest are skipped and reported. |
| Shift duty & days in shift | An executive (or an HoD / shift in-charge / admin on their behalf) records shift duty at a **region** (WRLDC, NLDC, NRLDC, SRLDC, ERLDC, NERLDC — admin-configurable) **from date – to date**. It goes to the executive's HoD (or delegate) for approval; an entry made by the approver is approved on entry. Overlapping entries are refused; every step is audited and notified. The page shows **days in shift per executive** for any period (default: current month): approved days per region, M/E/N shifts rostered in this app, and a total that counts each calendar day once. Exportable as Excel/PDF (report "Days in shift per executive"). The HoD is warned when the executive is also rostered at WRLDC in the same period. |
| Notifications | In-app for every event in the spec. Email via Microsoft Graph and Teams via webhook when configured (`.env`). |
| Scheduled jobs | Approval reminder → escalation (to delegate, then admin) on timeout. Requests still pending when the shift starts become *unfilled*. Upcoming-shift reminders. |
| Dashboard | Total / available / on leave / pending approvals / replacements approved / unfilled shifts, department-wise duty distribution, shortages for the next 7 days, replacements in progress, my upcoming shifts. |
| Reports (Excel + PDF) | Duty ledger (the fairness table), replacement history, department-wise distribution, leave history, approval turnaround, rejection history, shift coverage, roster. |
| Admin config (no code changes) | Reference start date, priority rules (order), rest period, reminder/escalation hours, approver mode, weekly-off and holiday handling, department & HoD mapping, employee & eligibility master, shift master, holiday calendar, HoD delegation. |
| Interface | Collapsible sidebar (icons only, expands on hover; state remembered) with sectioned menu and badges · fixed header with page title, **English / हिंदी** switch, notification bell popover (polls every 30s, mark read / mark all read), user menu · **session inactivity timer** with a 2-minute warning and automatic sign-out (`NEXT_PUBLIC_IDLE_MINUTES`, default 30) · admin-only **"viewing now"** presence chip and **"View as" HoD / Shift In-charge / Employee** (menus and permissions follow the chosen role; audited) · toasts for action results · full-screen GovLoader on sign-in and page loads · mobile drawer and footer. |
| Audit | Every transaction records the actor, employee, timestamp, previous → revised status and remarks: leave, replacement iterations, approvals and rejections, overrides, master and settings changes (before/after), logins and report exports. |

## Priority algorithm

Default rules: **fewest replacement duties since the reference date → earliest last duty → employee code** (the code makes ties deterministic). The spec's four priority rows collapse into exactly this ordering: "no duty yet" is a count of 0, and "recently performed" is simply the end of the list. The unit tests reproduce the spec's example (A5 B2 C0 D3 E1 → **C, E, B, D, A**). Admins can reorder the rules or add *same department first*.

## Decisions that need your confirmation

These are places where the spec was ambiguous, or would cause problems if taken literally. Each one is a setting, not hard-coded:

1. **"Only completed duties count" makes the fairness rule fail.** Taken literally, the employee with 0 duties is proposed for *every* replacement raised before their first duty is completed. One leave covering three shifts would put all three on the same person. Default: approved-but-upcoming duties **and open proposals** count as load. You can switch back to strict "completed only" in settings. Cancelled and rejected requests never count.
2. **Which HoD approves a replacement?** The spec says "respective HoD", which could mean either side. Default: the **HoD of the proposed employee**, because they are releasing their staff. Alternative: the HoD of the employee being replaced.
3. **Weekends and public holidays as unavailability.** A 24×7 control room runs shifts on those days, so blocking everyone on holidays would leave every holiday shift unfilled. Default: a *fixed weekly off* blocks the employee, and holidays do **not** block anyone (toggle available).
4. **Rest period default is 12h.** With the current timings (6h Morning, 6h Evening, 12h Night) this blocks a same-day Morning + Evening double and Night → next-day Evening, but allows Evening → next Morning (exactly 12h). If your duty rules permit a Morning + Evening double, lower it in settings.
5. **The replacement employee is never asked.** The spec only has the HoD approve. The candidate gets a notification but cannot accept or decline. If consent is needed, it adds one step before the HoD.
6. **Raw duty counts are unfair to new joiners and across tenures.** Someone who joins after the reference date starts at 0 and absorbs the next several duties. Night and weekend replacements also weigh the same as a weekday morning. With a 12h Night and 6h Morning/Evening this matters more: covering a night counts the same as covering a 6h morning. Weighting by hours is the recommended next rule. Possible later rules: count per month of eligibility, or a weighted count.
7. **Consecutive nights.** With 12h nights and a 12h rest rule, someone who has just finished their second night (08:30) is legally available for a *third* night that evening, on their first "off" day, and with 0 duties they rank first. A "maximum consecutive nights" rule (or "do not use the first off-day after nights") is recommended; it is not enforced yet.
8. **Exhausted requests** notify shift in-charges and admins, show as *Unfilled shifts* on the dashboard, and can be re-run or covered by a manual override. There is no automatic "relax the rules" fallback, deliberately.

## Not done yet

- **Microsoft Entra ID SSO is not wired in.** Login currently uses email and password (bcrypt, signed HTTP-only session cookie, 12h). Entra/OIDC needs your tenant's app registration. The session layer (`src/lib/auth.ts`) is the single place to add it.
- Email and Teams delivery is implemented but untested here (needs tenant credentials).
- No bulk employee import (CSV/HRMS).
- No database migrations folder yet (uses `prisma db push`). Run `prisma migrate dev --name init` before the first production deployment.

## Live demo (GitHub Pages)

**https://prasadbabunaik.github.io/Shift-Roster-Management/** is a browser-only demo in `docs/`. It runs the same replacement engine and rules, ported to JavaScript (including the admin **Shift teams & rotation** page and the **Shift duty & days in shift** page), against demo data stored in each visitor's `localStorage`. You switch between users from the top bar instead of logging in. It has no server, no real email, and no shared data between users. **Do not deploy `docs/` as the product**: the production application is the Next.js + PostgreSQL app below. The demo uses the same theme as the app: `node docs/build/build-css.mjs` regenerates its CSS from `src/app/globals.css` and rebuilds the single-file copy — run it after changing either.

## Running locally

```bash
cp .env.example .env              # set DATABASE_URL, AUTH_SECRET (32+ chars), CRON_SECRET
npm install
npx prisma db push                # create tables
npm run db:seed -- --reset        # demo data: 36 staff, 4 shift teams on the M M E E N N OFF OFF rotation, ~105 days of roster; shifts Morning 08:30–14:30, Evening 14:30–20:30, Night 20:30–08:30
npm run dev                       # http://localhost:3000
```

Demo logins (password `Password@123`): `admin@wrldc.example` (admin), `rajesh.kulkarni@wrldc.example` (HoD, System Operation), `prakash.rao@wrldc.example` (shift in-charge), `amit.shah@wrldc.example` (employee).

### Tests

```bash
npm test                                                     # unit tests (ranking)
TEST_DATABASE_URL=postgresql://…/roster_test npm test        # + integration tests (wipes that DB)
```

The integration tests cover: proposing by priority, rejecting then proposing the next candidate, approving and revising the roster, the audit trail, approver authorisation, leave approval raising replacements, simultaneous requests being spread across employees, exhaustion when every alternative is rejected, and blocking overlapping assignments.

## Deployment (Linux + Nginx)

```bash
npm ci && npx prisma migrate deploy && npm run build
npm start -- -p 3000                         # run under systemd
```

- Put Nginx in front as a reverse proxy to `127.0.0.1:3000` with TLS.
- Scheduled jobs: every 5 minutes, either `curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://host/api/jobs/tick` or `npm run jobs:tick` from cron or a systemd timer.
- Set `APP_URL` for links in emails. Optionally set `NEXT_PUBLIC_ORG_NAME` (defaults to `WRLDC`) and `NEXT_PUBLIC_IDLE_MINUTES` (inactivity sign-out, default 30; `NEXT_PUBLIC_*` values are fixed at build time).
- The Grid-India logos are in `public/` (`logo-full.png`, `logo-icon.png`). The UI uses the Inter font when installed and falls back to system fonts; it makes no external font requests, so it works on an isolated network.

All times are IST (UTC+05:30). Shifts whose end time is before their start time run past midnight.
