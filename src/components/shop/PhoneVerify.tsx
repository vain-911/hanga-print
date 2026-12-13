"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icon";

const subscribe = () => () => {};
const browserReady = () => true;
const serverReady = () => false;

export function PhoneVerify({ onVerified, purpose }: { onVerified: (phone: string) => void; purpose: "checkout" | "enroll" }) {
  const inputId = useId();
  const ready = useSyncExternalStore(subscribe, browserReady, serverReady);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"send" | "verify" | null>(null);
  const [resent, setResent] = useState(false);

  async function request(step: "send" | "verify", values?: FormData) {
    setError(null);
    setResent(false);
    setPending(step);
    const number = sent ?? String(values?.get("phone") ?? phone);
    if (!sent) setPhone(number);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(`/api/otp/${step}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: number, code: String(values?.get("code") ?? code), purpose }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Please try again.");
      if (step === "verify" && sent) {
        onVerified(sent);
      } else {
        setResent(!!sent);
        setSent(result.phone);
        setDevCode(result.devCode ?? null);
        setCode("");
      }
    } catch (error) {
      setError(error instanceof TypeError || controller.signal.aborted
        ? "We couldn’t connect. Check your connection and try again."
        : error instanceof Error ? error.message : "Please try again.");
    } finally {
      clearTimeout(timeout);
      setPending(null);
    }
  }

  return (
    <form onSubmit={(event) => { event.preventDefault(); void request(sent ? "verify" : "send", new FormData(event.currentTarget)); }} className="space-y-3">
      {!sent ? (
        <div>
          <label htmlFor={inputId} className="label">Mobile number</label>
          <input id={inputId} name="phone" className="input" type="tel" autoComplete="tel" placeholder="078 123 4567" defaultValue={phone}
            minLength={9} maxLength={25} disabled={!!pending} required />
          <p className="hint">We’ll text you a six-digit code to verify this number.</p>
        </div>
      ) : (
        <div>
          <label htmlFor={inputId} className="label">Code sent to {sent}</label>
          <input key="code" id={inputId} name="code" className="input tabular tracking-widest" inputMode="numeric" autoComplete="one-time-code"
            maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} disabled={!!pending} required autoFocus />
          {devCode && <p className="mt-2 rounded-lg bg-accent-container px-3 py-2 text-xs text-accent-on"><Icon name="science" size={14} /> Test mode. Your code is <b className="tabular">{devCode}</b></p>}
          {resent && <p className="hint" role="status">A new code was sent. Use the most recent message.</p>}
        </div>
      )}
      {error && <p role="alert" className="rounded-xl bg-danger-container p-3 text-sm text-danger">{error}</p>}
      <button className="btn-primary w-full" disabled={!ready || !!pending || (!!sent && code.length !== 6)}>
        {sent ? pending === "verify" ? "Checking…" : "Verify" : pending === "send" ? "Sending…" : "Send code"}
      </button>
      {sent && <div className="flex flex-wrap justify-between gap-x-3">
        <button type="button" className="btn px-0 text-primary" disabled={!!pending} onClick={() => void request("send")}>{pending === "send" ? "Sending…" : "Resend code"}</button>
        <button type="button" className="btn px-0 text-slate" disabled={!!pending} onClick={() => {
          setSent(null); setCode(""); setError(null); setDevCode(null); setResent(false);
        }}>Use a different number</button>
      </div>}
    </form>
  );
}
