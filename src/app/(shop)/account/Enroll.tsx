"use client";

import { useState, type FormEvent } from "react";
import { PhoneVerify } from "@/components/shop/PhoneVerify";
import { PasswordField, RecoveryCode } from "./SignIn";

export function Enroll({ initialName, verified, checkout }: { initialName: string; verified: boolean; checkout: boolean }) {
  const [confirmed, setConfirmed] = useState(verified);
  const [recovery, setRecovery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState(initialName);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/customer/enroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error);
        if (response.status === 401) setConfirmed(false);
      } else {
        setRecovery(result.recoveryCode);
      }
    } catch {
      setError("We couldn’t connect. Check your connection, then try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {recovery ? <RecoveryCode code={recovery} href={checkout ? "/checkout" : "/account"} label={checkout ? "Return to checkout" : "Open my account"} />
        : confirmed ? (
          <form onSubmit={submit} className="space-y-4">
            <p className="badge-success">Phone verified</p>
            <div>
              <label className="label" htmlFor="enroll-name">Full name</label>
              <input className="input" id="enroll-name" name="name" autoComplete="name" minLength={2} maxLength={80}
                value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
            <PasswordField creating />
            <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Set password"}</button>
          </form>
        ) : <PhoneVerify purpose="enroll" onVerified={() => { setError(""); setConfirmed(true); }} />}
    </div>
  );
}
