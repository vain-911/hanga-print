"use client";
import { useActionState, useRef, useState } from "react";
import { Icon } from "@/components/Icon";

type R = { error?: string; ok?: boolean } | null;
type Act = (prev: R, f: FormData) => Promise<R>;

/** Small wrapper: a form bound to a server action, with pending + error state. */
export function ActionForm({ action, children, submit, variant = "btn-primary", confirm, className = "" }: {
  action: Act; children?: React.ReactNode; submit: string; variant?: string; confirm?: string; className?: string;
}) {
  const [state, act, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={act} className={`space-y-3 ${className}`} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {children}
      <button className={variant} disabled={pending}>{pending ? "Saving…" : submit}</button>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}

export function Collapsible({ label, icon, children, variant = "btn-ghost" }: { label: string; icon?: string; children: React.ReactNode; variant?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className={variant} onClick={() => setOpen((o) => !o)} aria-expanded={open}>{icon && <Icon name={icon} size={18} />} {label}</button>
      {open && <div className="mt-3 rounded-xl border border-line bg-ivory p-4">{children}</div>}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn-ghost btn-sm" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      <Icon name={done ? "check" : "content_copy"} size={16} /> {done ? "Copied" : label}
    </button>
  );
}
