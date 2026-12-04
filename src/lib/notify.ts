import { prisma } from "./db";

export type NotificationKind =
  | "LEAVE_SUBMITTED"
  | "LEAVE_APPROVED"
  | "LEAVE_REJECTED"
  | "POSTING_SUBMITTED"
  | "POSTING_DECIDED"
  | "REPLACEMENT_REQUESTED"
  | "REPLACEMENT_PROPOSED"
  | "APPROVAL_PENDING"
  | "APPROVAL_REMINDER"
  | "APPROVAL_ESCALATED"
  | "REPLACEMENT_APPROVED"
  | "REPLACEMENT_REJECTED"
  | "ROSTER_CHANGED"
  | "SHIFT_REMINDER"
  | "NO_REPLACEMENT_AVAILABLE";

/** Kinds that are also pushed to Teams (operationally critical). */
const TEAMS_KINDS: NotificationKind[] = ["NO_REPLACEMENT_AVAILABLE", "APPROVAL_ESCALATED"];

export type Notice = { kind: NotificationKind; title: string; body: string; link?: string };

/**
 * Creates in-app notifications and (best effort, non-blocking) delivers via email (Microsoft Graph)
 * and Microsoft Teams when configured.
 */
export async function notify(userIds: (string | null | undefined)[], n: Notice) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (!ids.length) return;
  await prisma.notification.createMany({
    data: ids.map((userId) => ({ userId, kind: n.kind, title: n.title, body: n.body, link: n.link })),
  });
  void deliverExternal(ids, n).catch((e) => console.error("[notify] external delivery failed", e));
}

export async function usersWithRole(role: "ADMIN" | "SHIFT_INCHARGE") {
  const rows = await prisma.employee.findMany({ where: { active: true, roles: { has: role } }, select: { id: true } });
  return rows.map((r) => r.id);
}

async function deliverExternal(ids: string[], n: Notice) {
  const url = n.link ? `${process.env.APP_URL ?? ""}${n.link}` : process.env.APP_URL ?? "";
  if (process.env.GRAPH_CLIENT_ID && process.env.GRAPH_SENDER_MAILBOX) {
    const users = await prisma.employee.findMany({ where: { id: { in: ids } }, select: { email: true } });
    await sendGraphMail(users.map((u) => u.email), n.title, `<p>${escapeHtml(n.body)}</p>${url ? `<p><a href="${url}">Open in Shift Roster</a></p>` : ""}`);
  }
  if (process.env.TEAMS_WEBHOOK_URL && TEAMS_KINDS.includes(n.kind)) {
    await fetch(process.env.TEAMS_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: `**${n.title}**\n\n${n.body}${url ? `\n\n${url}` : ""}` }),
    });
  }
}

let graphToken: { value: string; exp: number } | null = null;
async function sendGraphMail(to: string[], subject: string, html: string) {
  if (!to.length) return;
  if (!graphToken || graphToken.exp < Date.now() + 60_000) {
    const res = await fetch(`https://login.microsoftonline.com/${process.env.GRAPH_TENANT_ID}/oauth2/v2.0/token`, {
      method: "POST",
      body: new URLSearchParams({
        client_id: process.env.GRAPH_CLIENT_ID!,
        client_secret: process.env.GRAPH_CLIENT_SECRET!,
        scope: "https://graph.microsoft.com/.default",
        grant_type: "client_credentials",
      }),
    });
    if (!res.ok) throw new Error(`Graph token error ${res.status}`);
    const j = (await res.json()) as { access_token: string; expires_in: number };
    graphToken = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  }
  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${process.env.GRAPH_SENDER_MAILBOX}/sendMail`, {
    method: "POST",
    headers: { authorization: `Bearer ${graphToken.value}`, "content-type": "application/json" },
    body: JSON.stringify({
      message: { subject, body: { contentType: "HTML", content: html }, toRecipients: to.map((address) => ({ emailAddress: { address } })) },
      saveToSentItems: false,
    }),
  });
  if (!res.ok) throw new Error(`Graph sendMail error ${res.status}`);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
