import { NextResponse, type NextRequest } from "next/server";
import { runScheduledJobs } from "@/lib/jobs";

/** Called by cron/systemd timer every few minutes: approval reminders, escalations, expiry, shift reminders. */
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  return NextResponse.json(await runScheduledJobs());
}
