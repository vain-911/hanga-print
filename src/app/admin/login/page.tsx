"use client";
import { useActionState } from "react";
import { login } from "./actions";

export default function AdminLogin() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <div className="grid min-h-dvh place-items-center bg-ivory p-4">
      <form action={action} className="card w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-button font-brush text-xl text-white">H</span>
          <div><p className="font-bold">HangaPrint</p><p className="text-xs text-slate">Operations console</p></div>
        </div>
        <div><label className="label" htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" autoComplete="username" required /></div>
        <div><label className="label" htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" autoComplete="current-password" required /></div>
        {(state as { error?: string } | null)?.error && <p role="alert" className="text-sm text-danger">{(state as { error: string }).error}</p>}
        <button className="btn-primary w-full py-3" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}
