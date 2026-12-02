import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

/** Heartbeat from every open, visible tab. */
export async function POST() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  await prisma.employee.update({ where: { id: u.id }, data: { lastSeenAt: new Date() } });
  return NextResponse.json({ ok: true });
}

/** Who is viewing the application right now — real administrators only. */
export async function GET() {
  const u = await currentUser();
  if (!u || !u.realRoles.includes("ADMIN")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const viewers = await prisma.employee.findMany({
    where: { lastSeenAt: { gte: new Date(Date.now() - ONLINE_WINDOW_MS) }, active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, designation: true, roles: true },
  });
  return NextResponse.json({ count: viewers.length, viewers, self: u.id }, { headers: { "Cache-Control": "no-store" } });
}
