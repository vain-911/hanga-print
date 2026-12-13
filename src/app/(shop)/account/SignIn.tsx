"use client";

import Link from "next/link";
import { useActionState } from "react";
import { passwordSignIn, recoverPassword, replaceRecoveryCode } from "./actions";

export function SignIn({ checkout = false }: { checkout?: boolean }) {
  const [state, submit, pending] = useActionState(passwordSignIn, null);
  return (
    <form action={submit} className="space-y-4">
      {checkout && <input type="hidden" name="next" value="/checkout" />}
      <MobileNumber />
      <PasswordField />
      {state && "error" in state && <p className="text-sm text-danger" role="alert">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline" href="/account?mode=recover">Forgot password?</Link>
    </form>
  );
}

export function RecoverPassword() {
  const [state, submit, pending] = useActionState(recoverPassword, null);
  if (state && "recoveryCode" in state) {
    return <RecoveryCode code={state.recoveryCode} href="/account" label="Sign in with your new password" />;
  }
  return (
    <form action={submit} className="space-y-4">
      <MobileNumber />
      <div>
        <label className="label" htmlFor="recovery-code">Recovery code</label>
        <input className="input" id="recovery-code" name="recoveryCode" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={39} required />
      </div>
      <PasswordField creating />
      {state && "error" in state && <p className="text-sm text-danger" role="alert">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Resetting…" : "Reset password"}</button>
    </form>
  );
}

export function ManageRecoveryCode() {
  const [state, submit, pending] = useActionState(replaceRecoveryCode, null);
  return (
    <details className="border-t border-line pt-2">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Recovery code</summary>
      {state && "recoveryCode" in state ? <RecoveryCode code={state.recoveryCode} href="/account" label="Done" /> : (
        <form action={submit} className="space-y-3">
          <p className="text-sm text-slate">Replacing this code invalidates the one you saved before.</p>
          <PasswordField />
          {state && "error" in state && <p className="text-sm text-danger" role="alert">{state.error}</p>}
          <button className="btn-ghost w-full" disabled={pending}>{pending ? "Replacing…" : "Replace recovery code"}</button>
        </form>
      )}
    </details>
  );
}
function MobileNumber() {
  return (
    <div>
      <label className="label" htmlFor="account-phone">Mobile number</label>
      <input className="input" id="account-phone" name="phone" type="tel" autoComplete="username" placeholder="078 123 4567" maxLength={25} required />
    </div>
  );
}

export function PasswordField({ creating = false }: { creating?: boolean }) {
  return (
    <div>
      <label className="label" htmlFor="account-password">{creating ? "New password" : "Password"}</label>
      <input className="input" id="account-password" type="password" name="password" autoComplete={creating ? "new-password" : "current-password"}
        minLength={creating ? 15 : undefined} maxLength={256} aria-describedby={creating ? "password-hint" : undefined} required />
      {creating && <p id="password-hint" className="hint">Use at least 15 characters. A few unrelated words are easier to remember.</p>}
    </div>
  );
}

export function RecoveryCode({ code, href, label }: { code: string; href: string; label: string }) {
  return (
    <section aria-labelledby="recovery-title" className="space-y-4" aria-live="polite">
      <h2 id="recovery-title" className="text-xl font-semibold">Save your recovery code</h2>
      <p className="text-sm text-slate">Keep this somewhere private. You’ll need it if you forget your password. Each code works once and is shown only here.</p>
      <code className="block break-words rounded-xl bg-ivory p-3 text-base font-semibold">{code}</code>
      <a className="btn-primary w-full" href={href}>{label}</a>
    </section>
  );
}
