"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";

export function Simulator({ refId, back }: { refId: string; back: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const go = async (outcome: string) => {
    setBusy(true);
    const r = await fetch("/api/payments/sandbox", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref: refId, outcome }) });
    const b = await r.json();
    setMsg(`Callback result: ${b.result ?? b.error}`);
    setTimeout(() => router.push(back), 600);
  };
  return (
    <div className="space-y-3">
      <button className="btn-primary w-full py-3" disabled={busy} onClick={() => go("success")}><Icon name="check" /> Approve payment (enter PIN)</button>
      <button className="btn-ghost w-full py-3" disabled={busy} onClick={() => go("insufficient")}>Decline — insufficient balance</button>
      <button className="btn-ghost w-full py-3" disabled={busy} onClick={() => go("timeout")}>Let it time out</button>
      {msg && <p className="text-center text-xs text-slate">{msg}</p>}
    </div>
  );
}
