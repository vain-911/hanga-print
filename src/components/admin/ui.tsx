import { ADMIN_STATUS_LABEL, PROOF_LABEL, type OrderStatus, type ProofStatus } from "@/lib/orders/state";

export function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    PENDING_PAYMENT: "badge-neutral", PAID: "badge-info", IN_PRODUCTION: "badge-info", QC: "badge-warn",
    READY_FOR_PICKUP: "badge-success", OUT_FOR_DELIVERY: "badge-success", COMPLETED: "badge-success", CANCELLED: "badge-danger",
  };
  return <span className={cls[status] ?? "badge-neutral"}>{ADMIN_STATUS_LABEL[status as OrderStatus] ?? status}</span>;
}
export function ProofBadge({ status }: { status: string }) {
  if (status === "NOT_REQUIRED") return null;
  const cls = status === "APPROVED" || status === "WAIVED" ? "badge-success" : "badge-warn";
  return <span className={cls}>Proof: {PROOF_LABEL[status as ProofStatus]}</span>;
}
export const FLAG_LABEL: Record<string, string> = {
  LOW_RESOLUTION: "Low-res artwork",
  PAYMENT_MISMATCH: "Payment amount mismatch",
  PAID_AFTER_CANCEL: "Paid after cancel",
  DUPLICATE_PAYMENT: "Duplicate payment",
};
export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex min-w-0 flex-wrap items-end justify-between gap-3 lg:mb-6">
      <div className="min-w-0"><h1 className="break-words text-[30px] font-bold leading-[1.08] tracking-tight lg:text-[42px]">{title}</h1>{sub && <p className="mt-2 max-w-[65ch] text-sm text-slate lg:text-base">{sub}</p>}</div>
      {children}
    </div>
  );
}
