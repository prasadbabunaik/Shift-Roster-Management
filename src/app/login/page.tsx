import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { LoginForm } from "./form";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-xs font-semibold uppercase tracking-widest text-brand-600">{process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC"}</div>
          <h1 className="mt-1 text-2xl font-bold text-slate-800">Regional Shift Roster</h1>
          <p className="muted">Leave &amp; shift replacement management</p>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
