import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { prisma } from "./db";

const COOKIE = "srm_session";
export const VIEW_AS_COOKIE = "srm_view_as";
/** Roles a real administrator can preview the application as ("View as", as in the FTC portal). */
export const VIEW_AS_ROLES = ["HOD", "SHIFT_INCHARGE", "EMPLOYEE"] as const satisfies readonly Role[];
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
  const c = await cookies();
  c.delete(COOKIE);
  c.delete(VIEW_AS_COOKIE);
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
    if (!user || !user.active) return null;
    const realRoles = user.roles;
    // An administrator previewing as another role gets exactly that role's menus and permissions.
    const viewAs = (await cookies()).get(VIEW_AS_COOKIE)?.value as (typeof VIEW_AS_ROLES)[number] | undefined;
    if (realRoles.includes("ADMIN") && viewAs && (VIEW_AS_ROLES as readonly string[]).includes(viewAs)) {
      const roles: Role[] = viewAs === "EMPLOYEE" ? ["EMPLOYEE"] : [viewAs, "EMPLOYEE"];
      return { ...user, roles, realRoles, viewingAs: viewAs as Role | null };
    }
    return { ...user, realRoles, viewingAs: null as Role | null };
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
