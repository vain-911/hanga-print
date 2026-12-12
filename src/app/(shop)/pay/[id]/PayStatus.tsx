"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";

type Status = { status: string; paymentStatus: string; lastAttempt: { status: string; reason: string | null; ref: string; provider: string } | null };

export function PayStatus({ orderId, orderNumber, token, phone, amount, testMode, hasAccount }: { orderId: string; orderNumber: string; token: string; phone: string; amount: string; testMode: boolean; hasAccount: boolean }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);

  const poll = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/orders/${orderId}/status?t=${token}`, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Status unavailable");
      const data: Status = await response.json();
      if (!signal?.aborted) {
        setStatus(data);
        setStatusUnavailable(false);
      }
    } catch {
      if (!signal?.aborted) setStatusUnavailable(true);
    }
  }, [orderId, token]);

  useEffect(() => {
    const controller = new AbortController();
    void poll(controller.signal);
    const timer = setInterval(() => void poll(controller.signal), 3000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [poll]);

  const sendPrompt = async () => {
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/orders/${orderId}/pay?t=${token}`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Payment could not be started.");
      await poll();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Payment could not be started.");
    } finally {
      setBusy(false);
    }
  };

  const orderUrl = `/orders/${orderId}?t=${token}`;
  const paid = status?.paymentStatus === "PAID";
  const closed = status && status.status !== "PENDING_PAYMENT" && !paid;
  const pending = status?.lastAttempt?.status === "PENDING";
  const failed = !!status?.lastAttempt && !pending;
  const title = paid ? "Payment received!" : closed ? "Payment closed" : pending ? "Check your phone" : failed ? "Payment not completed" : "Pay with Mobile Money";

  return (
    <>
      <header className="mb-5 space-y-2">
        {pending && !closed && !paid && <span className="badge-warn">Awaiting confirmation</span>}
        <h1 className="h-display">{title}</h1>
        <p className="text-slate">Order {orderNumber}</p>
      </header>
      <div className="card space-y-4 p-5 sm:p-6">
        {!status ? <p role="status" className="text-slate">{statusUnavailable ? "Payment status is temporarily unavailable. We’ll check again shortly." : "Checking payment…"}</p> :
          paid ? (
            <>
              <p className="flex items-start gap-2"><Icon name="check_circle" className="text-success" /> Your order is confirmed. We’ve sent a tracking link by SMS to {phone}.</p>
              <Link href={orderUrl} className="btn-primary w-full">Track my order</Link>
              {hasAccount
                ? <Link href="/account" className="btn-ghost w-full">Go to my account</Link>
                : <section className="space-y-2 border-t border-line pt-4" aria-labelledby="account-invite-title">
                    <h2 id="account-invite-title" className="font-semibold">Create an account</h2>
                    <p className="text-sm text-slate">Save your profile and see orders linked to your mobile number whenever you sign in. You can keep tracking this order without an account.</p>
                    <Link href="/account?setup=1" className="btn-ghost">Set up account</Link>
                  </section>}
            </>
          ) : closed ? (
            <Link href={orderUrl} className="btn-primary w-full">View order status</Link>
          ) : pending ? (
            <>
              <p className="text-slate">Approve the Mobile Money prompt for <strong className="text-ink">{amount}</strong> on <strong className="text-ink">{phone}</strong>. We’ll update your order when payment is confirmed.</p>
              {testMode && status.lastAttempt?.provider === "sandbox" && <Link href={`/pay/sandbox/${status.lastAttempt.ref}?o=${orderId}&t=${token}`} className="btn-ghost w-full">Open test payment simulator</Link>}
              <Link href={orderUrl} className="btn-primary w-full">View order status</Link>
              <button type="button" className="btn-ghost w-full" onClick={sendPrompt} disabled={busy}>{busy ? "Sending…" : "Didn’t get the prompt? Send again"}</button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-line pb-3"><span className="text-slate">Total to pay</span><strong className="tabular text-[24px] font-semibold">{amount}</strong></div>
              <div><p className="label">Mobile Money provider</p><p className="rounded-xl border border-line p-3">{testMode ? "Mobile Money (test mode)" : "Mobile Money"}</p></div>
              <div><p className="label">Mobile Money number</p><p className="rounded-xl border border-line p-3">{phone}</p></div>
              {failed && <p role="status" className="rounded-xl bg-warning-container p-3 text-sm text-warning">{status.lastAttempt?.reason || "The previous payment was not completed."} Your order is saved and you can try again.</p>}
              <p className="flex items-center gap-2 rounded-xl bg-primary-container p-3 text-sm font-medium text-primary-on"><Icon name="smartphone" size={18} /> Approve the payment prompt on your phone.</p>
              <button type="button" className="btn-primary w-full" onClick={sendPrompt} disabled={busy}>{busy ? "Sending…" : "Send payment prompt"}</button>
              {testMode && <p className="text-sm text-slate">Test mode: no real money is charged.</p>}
            </>
          )}
        {error && <p role="alert" className="rounded-xl bg-danger-container p-3 text-sm text-danger">{error}</p>}
      </div>
    </>
  );
}
