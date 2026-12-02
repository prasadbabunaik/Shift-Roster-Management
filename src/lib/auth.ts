import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { prisma } from "./db";

const COOKIE = "srm_session";
const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  return new TextEncoder().encode(s);
};

export async function createSession(employeeId: string) {
  const token = await new SignJWT({ sub: employeeId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 12 * 3600,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export const currentUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    const user = await prisma.employee.findUnique({
      where: { id: payload.sub },
      include: { department: true, headOf: true },
    });
    return user && user.active ? user : null;
  } catch {
    return null;
  }
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

export async function requireUser(...roles: Role[]): Promise<CurrentUser> {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (roles.length && !hasRole(u, ...roles)) redirect("/?error=" + encodeURIComponent("You are not authorised to access that page."));
  return u;
}

export function hasRole(u: { roles: Role[] }, ...roles: Role[]) {
  return u.roles.includes("ADMIN") || roles.some((r) => u.roles.includes(r));
}
