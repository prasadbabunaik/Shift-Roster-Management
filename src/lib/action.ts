import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { UserError } from "./errors";

function back(path: string | undefined, key: "ok" | "error", msg: string) {
  const u = new URL(path || "/", "http://x");
  u.searchParams.delete("ok");
  u.searchParams.delete("error");
  u.searchParams.set(key, msg);
  return u.pathname + u.search;
}

/**
 * Runs a mutation from a server action and redirects back to the page it came from
 * with ?ok= or ?error= so the page can show a flash message.
 */
export async function act(fn: () => Promise<string | void>, to?: string | (() => string)): Promise<never> {
  const ref = (await headers()).get("referer");
  const from = (typeof to === "string" ? to : undefined) ?? (ref ? new URL(ref).pathname + new URL(ref).search : "/");
  let msg: string | void;
  try {
    msg = await fn();
  } catch (e) {
    unstable_rethrow(e);
    if (!(e instanceof UserError)) console.error(e);
    redirect(back(from, "error", e instanceof UserError ? e.message : "Something went wrong. The error has been logged."));
  }
  revalidatePath("/", "layout");
  redirect(back((typeof to === "function" ? to() : to) ?? from, "ok", msg || "Saved."));
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
