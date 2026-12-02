import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/** Header bell: unread count + the latest notifications. */
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const [unread, items] = await Promise.all([
    prisma.notification.count({ where: { userId: u.id, read: false } }),
    prisma.notification.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { id: true, kind: true, title: true, body: true, link: true, read: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({ unread, items }, { headers: { "Cache-Control": "no-store" } });
}

/** Mark one ({ id }) or all ({ all: true }) of the caller's notifications as read. */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; all?: unknown };
  if (body.all === true) {
    await prisma.notification.updateMany({ where: { userId: u.id, read: false }, data: { read: true } });
  } else if (typeof body.id === "string") {
    // Scoped to the caller: another user's notification id simply matches nothing.
    await prisma.notification.updateMany({ where: { id: body.id, userId: u.id }, data: { read: true } });
  } else {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
