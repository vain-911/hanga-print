"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";

/** Two-step SMS verification. Calls onVerified after the session cookie is set. */
export function PhoneVerify({ onVerified, cta = "Send code" }: { onVerified: () => void; cta?: string }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setErr(null); setBusy(true);
    const r = await fetch("/api/otp/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone }) });
    const b = await r.json(); setBusy(false);
    if (!r.ok) return setErr(b.error);
    setSent(b.phone); setDevCode(b.devCode ?? null);
  };
  const verify = async () => {
    setErr(null); setBusy(true);
    const r = await fetch("/api/otp/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone: sent, code }) });
    const b = await r.json(); setBusy(false);
    if (!r.ok) return setErr(b.error);
    onVerified();
  };

  return (
    <div className="space-y-3">
      {!sent ? (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="space-y-3">
          <div>
            <label htmlFor="phone" className="label">Mobile number</label>
            <input id="phone" className="input" inputMode="tel" autoComplete="tel" placeholder="078 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            <p className="hint">We’ll text you a 6-digit code. This number also receives order updates.</p>
          </div>
          <button className="btn-primary w-full py-3" disabled={busy || phone.length < 9}>{busy ? "Sending…" : cta}</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="space-y-3">
          <div>
            <label htmlFor="code" className="label">Code sent to {sent}</label>
            <input id="code" className="input tabular text-center text-lg tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} required autoFocus />
            {devCode && <p className="mt-2 rounded-lg bg-accent-container px-3 py-2 text-xs text-accent-on"><Icon name="science" size={14} /> Test mode — no SMS provider connected. Your code is <b className="tabular">{devCode}</b></p>}
          </div>
          <button className="btn-primary w-full py-3" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Verify"}</button>
          <button type="button" className="w-full text-sm text-slate hover:text-ink" onClick={() => { setSent(null); setCode(""); }}>Use a different number</button>
        </form>
      )}
      {err && <p role="alert" className="rounded-xl bg-danger-container p-3 text-sm text-danger">{err}</p>}
    </div>
  );
}
