import { prisma } from "./db";

export const PRIORITY_RULES = {
  LEAST_DUTIES: "Fewest replacement duties since reference date (0 duties first)",
  EARLIEST_LAST_DUTY: "Last replacement duty performed earliest (never performed first)",
  SAME_DEPARTMENT_FIRST: "Prefer employees from the requester's department",
} as const;
export type PriorityRule = keyof typeof PRIORITY_RULES;

export type Settings = {
  referenceStartDate: string; // YYYY-MM-DD
  restPeriodHours: number;
  approvalReminderHours: number;
  approvalEscalationHours: number;
  priorityRules: PriorityRule[];
  /** Count approved-but-not-yet-performed replacement duties in the fairness ranking */
  countScheduledDuties: boolean;
  approverMode: "CANDIDATE_HOD" | "REQUESTER_HOD";
  weeklyOffBlocksAvailability: boolean;
  holidaysBlockAvailability: boolean;
  shiftReminderHours: number;
  /** Rotation cycle followed by every shift team, e.g. M M E E N N OFF OFF (shift codes or OFF) */
  rotationPattern: string[];
  /** Day on which a team with offset 0 is at position 1 of the pattern */
  rotationAnchorDate: string;
  /** Regions / control rooms an executive can be posted to for shift duty */
  shiftRegions: string[];
};

export const DEFAULT_SETTINGS: Settings = {
  referenceStartDate: "2026-01-01",
  restPeriodHours: 12,
  approvalReminderHours: 4,
  approvalEscalationHours: 12,
  priorityRules: ["LEAST_DUTIES", "EARLIEST_LAST_DUTY"],
  countScheduledDuties: true,
  approverMode: "CANDIDATE_HOD",
  weeklyOffBlocksAvailability: true,
  holidaysBlockAvailability: false,
  shiftReminderHours: 18,
  rotationPattern: ["M", "M", "E", "E", "N", "N", "OFF", "OFF"],
  rotationAnchorDate: "2026-01-05",
  shiftRegions: ["WRLDC", "NLDC", "NRLDC", "SRLDC", "ERLDC", "NERLDC"],
};

export async function getSettings(): Promise<Settings> {
  const rows = await prisma.setting.findMany();
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value;
  return out as Settings;
}

export async function saveSettings(values: Partial<Settings>, actor?: string) {
  for (const [key, value] of Object.entries(values)) {
    await prisma.setting.upsert({
      where: { key },
      create: { key, value: value as never, updatedBy: actor },
      update: { value: value as never, updatedBy: actor },
    });
  }
}
