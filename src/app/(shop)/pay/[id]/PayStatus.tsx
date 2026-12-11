"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";

type S = { status: string; paymentStatus: string; lastAttempt: { status: string; reason: string | null; ref: string; provider: string } | null };

export function PayStatus({ orderId, token, phone, amount, testMode }: { orderId: string; token: string; phone: string; amount: string; testMode: boolean }) {
  const router = useRouter();
  const [s, setS] = useState<S | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const poll = useCallback(async () => {
    const r = await fetch(`/api/orders/${orderId}/status?t=${token}`, { cache: "no-store" });
    if (r.ok) setS(await r.json());
  }, [orderId, token]);

  useEffect(() => {
    poll();
    const iv = setInterval(poll, 3000);
    return () => clearInterval(iv);
  }, [poll]);

  const retry = async () => {
    setErr(null); setBusy(true);
    const r = await fetch(`/api/orders/${orderId}/pay?t=${token}`, { method: "POST" });
    const b = await r.json(); setBusy(false);
    if (!r.ok) return setErr(b.error);
    if (b.nextUrl) router.push(`${b.nextUrl}?o=${orderId}&t=${token}`);
    else poll();
  };

  const orderUrl = `/orders/${orderId}?t=${token}`;
  if (!s) return <p className="text-center text-slate">Checking payment…</p>;

  if (s.paymentStatus !== "UNPAID") {
    return (
      <div className="text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-success-container"><Icon name="check_circle" size={36} className="text-success" /></span>
        <h1 className="h-section mt-4">Payment received!</h1>
        <p className="mt-2 text-slate">Your order is confirmed. We’ve sent a tracking link by SMS to {phone}.</p>
        <Link href={orderUrl} className="btn-primary mt-6">Track my order</Link>
      </div>
    );
  }

  const failed = s.lastAttempt?.status === "FAILED" || !s.lastAttempt;
  return (
    <div className="text-center">
      {failed ? (
        <>
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-danger-container"><Icon name="error" size={36} className="text-danger" /></span>
          <h1 className="h-section mt-4">Payment not completed</h1>
          <p className="mt-2 text-slate">{s.lastAttempt?.reason || "The payment could not be started."} Your order is saved — you can try again.</p>
          <button className="btn-primary mt-6" onClick={retry} disabled={busy}>{busy ? "Starting…" : `Try again · ${amount}`}</button>
        </>
      ) : (
        <>
          <span className="mx-auto grid h-16 w-16 animate-pulse place-items-center rounded-full bg-accent-container"><Icon name="smartphone" size={36} className="text-accent-on" /></span>
          <h1 className="h-section mt-4">Approve on your phone</h1>
          <p className="mt-2 text-slate">We sent a Mobile Money request of <b>{amount}</b> to <b>{phone}</b>. Enter your PIN to approve. This page updates automatically.</p>
          {testMode && s.lastAttempt?.provider === "sandbox" && (
            <Link href={`/pay/sandbox/${s.lastAttempt.ref}?o=${orderId}&t=${token}`} className="btn-accent mt-6"><Icon name="science" /> Open test payment simulator</Link>
          )}
          <p className="mt-4 text-sm"><button onClick={retry} className="text-primary underline" disabled={busy}>Didn’t get the prompt? Send again</button></p>
        </>
      )}
      {err && <p role="alert" className="mt-4 text-sm text-danger">{err}</p>}
      <p className="mt-8 text-xs text-slate"><Link href={orderUrl} className="underline">View order details</Link></p>
    </div>
  );
}
