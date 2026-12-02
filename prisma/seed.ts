/* Demo data: a regional control room with 4 teams on an 8-day M M E E N N OFF OFF rotation, 3 shifts (Morning 08:30–14:30, Evening 14:30–20:30, Night 20:30–08:30) run by 5 rotating teams,
 * plus day-staff from other departments who form the wider replacement pool. */
import { PrismaClient, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { addDays, shiftInterval, todayIST, dateOnly } from "../src/lib/time";
import { DEFAULT_SETTINGS } from "../src/lib/settings";
import { rotationCode, suggestedOffsets } from "../src/lib/rotation";

const prisma = new PrismaClient();
const PASSWORD = process.env.SEED_PASSWORD ?? "Password@123";

async function main() {
  if (process.argv.includes("--reset")) {
    await prisma.$transaction([
      prisma.notification.deleteMany(),
      prisma.auditLog.deleteMany(),
      prisma.replacementAttempt.deleteMany(),
      prisma.replacementRequest.deleteMany(),
      prisma.shiftAssignment.deleteMany(),
      prisma.unavailability.deleteMany(),
      prisma.leaveRequest.deleteMany(),
      prisma.hodDelegation.deleteMany(),
      prisma.shiftTeamMember.deleteMany(),
      prisma.shiftTeam.deleteMany(),
      prisma.department.updateMany({ data: { hodId: null } }),
      prisma.employee.deleteMany(),
      prisma.department.deleteMany(),
      prisma.shiftType.deleteMany(),
      prisma.holiday.deleteMany(),
      prisma.setting.deleteMany(),
    ]);
  } else if (await prisma.employee.count()) {
    console.log("Database already seeded. Run with --reset to wipe and reseed.");
    return;
  }

  const hash = await bcrypt.hash(PASSWORD, 10);
  const depts = await Promise.all(
    [
      ["SO", "System Operation"],
      ["MO", "Market Operation"],
      ["SCADA", "SCADA & Communication"],
      ["IT", "Information Technology"],
      ["SL", "System Logistics"],
    ].map(([code, name]) => prisma.department.create({ data: { code, name } })),
  );
  const D = Object.fromEntries(depts.map((d) => [d.code, d]));

  let n = 1;
  const mk = async (o: {
    name: string;
    dept: string;
    designation: string;
    roles?: Role[];
    working?: boolean;
    inCharge?: boolean;
    weeklyOff?: number | null;
    email?: string;
  }) =>
    prisma.employee.create({
      data: {
        empCode: `E${String(n++).padStart(4, "0")}`,
        name: o.name,
        email: o.email ?? `${o.name.toLowerCase().replace(/[^a-z]+/g, ".")}@wrldc.example`,
        passwordHash: hash,
        designation: o.designation,
        departmentId: D[o.dept].id,
        roles: o.roles ?? ["EMPLOYEE"],
        eligibleWorking: o.working ?? true,
        eligibleInCharge: o.inCharge ?? false,
        weeklyOff: o.weeklyOff === undefined ? 0 : o.weeklyOff,
      },
    });

  const admin = await mk({ name: "System Administrator", dept: "IT", designation: "Manager (IT)", roles: ["ADMIN", "EMPLOYEE"], working: false, email: "admin@wrldc.example" });
  const hods: Record<string, Awaited<ReturnType<typeof mk>>> = {};
  const hodNames: Record<string, string> = { SO: "Rajesh Kulkarni", MO: "Anita Deshpande", SCADA: "Vikram Joshi", IT: "Meera Iyer", SL: "Suresh Patil" };
  for (const code of Object.keys(hodNames)) {
    hods[code] = await mk({ name: hodNames[code], dept: code, designation: "Chief Manager & HoD", roles: ["HOD", "EMPLOYEE"], working: false, inCharge: code === "SO" });
    await prisma.department.update({ where: { id: D[code].id }, data: { hodId: hods[code].id } });
  }

  // 4 shift teams (A–D) on an 8-day cycle M M E E N N OFF OFF, offset 2 days apart:
  // every day exactly one team is on each shift and one team is off. Each team: 1 in-charge + 3 working.
  const teamNames = [
    ["Prakash Rao", "Amit Shah", "Neha Gupta", "Rohan Mehta"],
    ["Sunil Pawar", "Kavita Nair", "Arjun Singh", "Pooja Jain"],
    ["Deepak Verma", "Sneha Kulkarni", "Rahul Bhosale", "Isha Trivedi"],
    ["Manoj Tiwari", "Priya Menon", "Karan Malhotra", "Divya Reddy"],
  ];
  const teamDept = ["SO", "SO", "MO", "SO"];
  const teams: { ic: string; w: string[] }[] = [];
  for (let t = 0; t < teamNames.length; t++) {
    const [icName, ...wNames] = teamNames[t];
    const ic = await mk({ name: icName, dept: teamDept[t], designation: "Senior Manager (Shift In-charge)", roles: ["SHIFT_INCHARGE", "EMPLOYEE"], inCharge: true, weeklyOff: null });
    const w = [];
    for (const wn of wNames) w.push((await mk({ name: wn, dept: teamDept[t], designation: "Engineer (Shift)", weeklyOff: null })).id);
    teams.push({ ic: ic.id, w });
  }

  // Day-staff replacement pool across departments (weekly off: Sunday).
  const pool = [
    ["Ganesh Kale", "MO", true], ["Shalini Pillai", "MO", false], ["Harish Bhat", "SCADA", false], ["Lata Mane", "SCADA", true],
    ["Omkar Sawant", "IT", false], ["Farah Khan", "SL", false], ["Tushar Ghosh", "SL", true], ["Varsha Naik", "SO", false],
    ["Yogesh Shinde", "SO", true], ["Bhavna Desai", "MO", false],
    ["Ashok Yadav", "SCADA", true], ["Swati Joshi", "SCADA", false], ["Nikhil Chavan", "SCADA", false], ["Ritu Saxena", "SCADA", false],
  ] as const;
  const poolIds: string[] = [];
  for (const [name, dept, ic] of pool) {
    poolIds.push((await mk({ name, dept, designation: ic ? "Manager" : "Deputy Manager", inCharge: ic })).id);
  }

  const shifts = await Promise.all(
    [
      ["M", "Morning", "08:30", "14:30", 1],
      ["E", "Evening", "14:30", "20:30", 2],
      ["N", "Night", "20:30", "08:30", 3],
    ].map(([code, name, startTime, endTime, sortOrder]) =>
      prisma.shiftType.create({
        data: { code: code as string, name: name as string, startTime: startTime as string, endTime: endTime as string, sortOrder: sortOrder as number, requiredWorking: 3, requiredInCharge: 1 },
      }),
    ),
  );

  const today = todayIST();
  const refDate = addDays(today, -60);
  await prisma.setting.create({ data: { key: "referenceStartDate", value: refDate.toISOString().slice(0, 10) } });

  const pattern = DEFAULT_SETTINGS.rotationPattern;
  const anchor = dateOnly(DEFAULT_SETTINGS.rotationAnchorDate);
  const offsets = suggestedOffsets(pattern.length, teams.length); // 0, 2, 4, 6
  for (let t = 0; t < teams.length; t++) {
    await prisma.shiftTeam.create({
      data: {
        name: `Team ${String.fromCharCode(65 + t)}`,
        offsetDays: offsets[t],
        members: { create: [{ employeeId: teams[t].ic, category: "IN_CHARGE" }, ...teams[t].w.map((employeeId) => ({ employeeId, category: "WORKING" as const }))] },
      },
    });
  }
  const byCode = Object.fromEntries(shifts.map((x) => [x.code, x]));
  const from = addDays(today, -60);
  const to = addDays(today, 45);
  const rows = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (let t = 0; t < teams.length; t++) {
      const code = rotationCode(pattern, anchor, offsets[t], d);
      if (code === "OFF") continue;
      const st = byCode[code];
      const iv = shiftInterval(d, st.startTime, st.endTime);
      rows.push({ date: d, shiftTypeId: st.id, employeeId: teams[t].ic, category: "IN_CHARGE" as const, ...iv, createdById: admin.id });
      for (const w of teams[t].w) rows.push({ date: d, shiftTypeId: st.id, employeeId: w, category: "WORKING" as const, ...iv, createdById: admin.id });
    }
  }
  await prisma.shiftAssignment.createMany({ data: rows });

  // Historical replacement duties since the reference date (mirrors the spec's illustration: 5,2,0,3,1).
  const history: [number, number][] = [[0, 5], [1, 2], [2, 0], [3, 3], [4, 1], [5, 1], [7, 2]];
  let offset = 3;
  for (const [pi, count] of history) {
    for (let k = 0; k < count; k++) {
      const day = addDays(refDate, offset);
      offset += 3;
      if (day.getUTCDay() === 0) continue; // weekly off
      const target = await prisma.shiftAssignment.findFirst({
        where: { date: day, category: "WORKING", status: "ACTIVE", shiftType: { code: "E" } },
      });
      if (!target) continue;
      await prisma.shiftAssignment.update({ where: { id: target.id }, data: { status: "REPLACED" } });
      const repl = await prisma.shiftAssignment.create({
        data: { date: day, shiftTypeId: target.shiftTypeId, employeeId: poolIds[pi], category: "WORKING", startsAt: target.startsAt, endsAt: target.endsAt, isReplacement: true, originalEmployeeId: target.employeeId, createdById: admin.id },
      });
      const req = await prisma.replacementRequest.create({
        data: { assignmentId: target.id, category: "WORKING", requestedById: target.employeeId, reason: "Personal reasons (historical)", status: "APPROVED", resultAssignmentId: repl.id, closedAt: day, createdAt: addDays(day, -2) },
      });
      const owner = await prisma.employee.findUniqueOrThrow({ where: { id: poolIds[pi] } });
      await prisma.replacementAttempt.create({
        data: { requestId: req.id, iteration: 1, candidateId: poolIds[pi], approverId: (await prisma.department.findUniqueOrThrow({ where: { id: owner.departmentId } })).hodId!, status: "APPROVED", rankingSnapshot: { historical: true }, decidedAt: addDays(day, -1), createdAt: addDays(day, -2) },
      });
    }
  }

  for (const y of [2026, 2027]) {
    for (const [md, name] of [["01-26", "Republic Day"], ["08-15", "Independence Day"], ["10-02", "Gandhi Jayanti"], ["05-01", "Maharashtra Day"]]) {
      await prisma.holiday.create({ data: { date: dateOnly(`${y}-${md}`), name } });
    }
  }

  // Some unavailability so the engine has something to skip.
  const iso = (d: Date, hhmm: string) => new Date(`${d.toISOString().slice(0, 10)}T${hhmm}:00+05:30`);
  await prisma.unavailability.createMany({
    data: [
      { employeeId: poolIds[2], type: "TRAINING", start: iso(addDays(today, 2), "09:00"), end: iso(addDays(today, 4), "18:00"), note: "NPTI protection course" },
      { employeeId: poolIds[4], type: "MEETING", start: iso(addDays(today, 3), "10:00"), end: iso(addDays(today, 3), "16:00"), note: "OCC meeting" },
      { employeeId: poolIds[6], type: "OFFICIAL_ASSIGNMENT", start: iso(addDays(today, 1), "08:00"), end: iso(addDays(today, 6), "20:00"), note: "Site visit" },
    ],
  });
  // A pending leave for the SO HoD to action.
  await prisma.leaveRequest.create({
    data: { employeeId: teams[0].w[0], leaveType: "Earned Leave", startDate: addDays(today, 5), endDate: addDays(today, 7), reason: "Family function", approverId: hods.SO.id },
  });

  console.log(`Seeded ${await prisma.employee.count()} employees, ${rows.length} roster assignments.`);
  console.log(`Login: admin@wrldc.example / ${PASSWORD}  (HoD SO: rajesh.kulkarni@wrldc.example, employee: amit.shah@wrldc.example)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
