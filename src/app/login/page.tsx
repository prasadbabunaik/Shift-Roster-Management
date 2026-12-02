import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { LoginForm } from "./form";
import { TowerIllustration } from "./tower";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  const org = process.env.NEXT_PUBLIC_ORG_NAME ?? "WRLDC";
  const year = new Date().getFullYear();
  return (
    <div className="flex min-h-screen items-center justify-center p-4 lg:p-8" style={{ background: "#eef2f7" }}>
      <div className="flex w-full max-w-[900px] overflow-hidden rounded-2xl" style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.14), 0 0 0 1px rgba(0,0,0,0.07)" }}>
        {/* Branding panel */}
        <div className="relative hidden w-[400px] shrink-0 flex-col overflow-hidden lg:flex" style={{ background: "#0B2A5B" }}>
          <div className="h-[3px] w-full shrink-0" style={{ background: "#E8821C" }} />
          <div className="pointer-events-none absolute inset-0 top-[3px] opacity-[0.09] select-none">
            <TowerIllustration />
          </div>
          <div className="relative z-10 flex h-full flex-col px-10 py-10">
            <div className="mt-4 flex flex-col items-center gap-6 text-center">
              <div className="relative">
                <div className="flex size-32 items-center justify-center rounded-full" style={{ background: "rgba(255,255,255,0.06)", border: "1.5px solid rgba(255,255,255,0.14)" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logo-icon.png" alt="Grid India" width={108} height={108} className="object-contain" />
                </div>
                <span className="absolute top-1 right-1 size-3 rounded-full border-2 border-[#0B2A5B]" style={{ background: "#E8821C" }} />
              </div>
              <div className="space-y-1">
                <h1 className="text-[26px] leading-none font-bold tracking-tight text-white uppercase">GRID-INDIA</h1>
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase" style={{ color: "rgba(255,255,255,0.45)" }}>
                  Grid Controller Of India Limited
                </p>
              </div>
              <div className="flex w-full items-center gap-3 px-4">
                <div className="h-px flex-1" style={{ background: "rgba(255,255,255,0.1)" }} />
                <div className="flex gap-1">
                  <span className="size-1 rounded-full" style={{ background: "#E8821C" }} />
                  <span className="size-1 rounded-full" style={{ background: "rgba(232,130,28,0.4)" }} />
                  <span className="size-1 rounded-full" style={{ background: "rgba(232,130,28,0.15)" }} />
                </div>
                <div className="h-px flex-1" style={{ background: "rgba(255,255,255,0.1)" }} />
              </div>
              <p className="max-w-[240px] text-center text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.55)" }}>
                {org} regional shift roster — leave, rotation and automated shift replacement
              </p>
            </div>
            <div className="mt-auto pt-8">
              <p className="mb-3 text-center text-[9px] font-semibold tracking-[0.18em] uppercase" style={{ color: "rgba(255,255,255,0.25)" }}>
                Shift cycle
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {["M 08:30", "E 14:30", "N 20:30", "OFF"].map((r) => (
                  <span key={r} className="rounded px-2 py-[3px] font-mono text-[9px] font-semibold" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.45)", border: "1px solid rgba(255,255,255,0.09)" }}>
                    {r}
                  </span>
                ))}
              </div>
              <p className="mt-6 text-center text-[9px] tracking-wide" style={{ color: "rgba(255,255,255,0.22)" }}>
                © {year} Grid India · Ministry of Power, Govt. of India
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="flex min-w-0 flex-1 flex-col justify-center bg-white">
          <div className="mx-auto w-full max-w-[360px] px-6 py-10 sm:px-8">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-icon.png" alt="Grid India" width={44} height={44} className="object-contain" />
              <div>
                <div className="text-sm font-bold">Grid India · {org}</div>
                <div className="text-[10px] text-muted-foreground">Regional Shift Roster</div>
              </div>
            </div>
            <div className="mb-7">
              <h2 className="text-2xl font-bold tracking-tight">Sign in</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">Access the {org} Regional Shift Roster</p>
            </div>
            <LoginForm />
            <p className="mt-8 text-center text-xs text-muted-foreground">© {year} Grid India · {org} Shift Roster</p>
          </div>
        </div>
      </div>
    </div>
  );
}
