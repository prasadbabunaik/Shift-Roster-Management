"use client";

import { useActionState, useState } from "react";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { GovLoader } from "@/components/gov-loader";
import { login } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  const [show, setShow] = useState(false);
  return (
    <>
      {pending && <GovLoader overlay size="page" theme="navy" label="Verifying credentials" sublabel="Please wait. Do not refresh this page." />}
      <form action={action} className="space-y-4">
        {state?.error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">
            <AlertCircle className="size-4 shrink-0" /> {state.error}
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email address</label>
          <input className="input h-10" id="email" name="email" type="email" required autoComplete="username" placeholder="you@wrldc.example" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <input className="input h-10 pe-10" id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" placeholder="Enter your password" />
            <button type="button" onClick={() => setShow((s) => !s)} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={show ? "Hide password" : "Show password"}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>
        <button className="btn mt-2 h-10 w-full" disabled={pending}>
          {pending && <GovLoader size="button" />}
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </>
  );
}
