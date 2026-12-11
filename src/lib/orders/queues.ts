import type { Order } from "@/db/schema";
import { PROOF_OVERDUE_HOURS } from "../config";
import { proofOpen } from "./state";

export const QUEUES = {
  review: { label: "Needs review", hint: "Flagged artwork or payment issue", icon: "flag", tone: "warn" },
  route: { label: "Ready to route", hint: "Paid — assign a partner", icon: "alt_route", tone: "info" },
  print: { label: "Ready to print", hint: "Routed — start production", icon: "print", tone: "info" },
  proof: { label: "Proofs", hint: "Waiting on customer or a new proof", icon: "fact_check", tone: "warn" },
  production: { label: "In production", hint: "At the partner", icon: "precision_manufacturing", tone: "neutral" },
  qc: { label: "Quality check", hint: "Inspect before release", icon: "verified", tone: "warn" },
  outgoing: { label: "Out / ready", hint: "Delivering or awaiting pickup", icon: "local_shipping", tone: "neutral" },
  refund: { label: "Refund needed", hint: "Money to return", icon: "currency_exchange", tone: "danger" },
  unpaid: { label: "Awaiting payment", hint: "Checkout not completed", icon: "hourglass_top", tone: "neutral" },
} as const;
export type QueueKey = keyof typeof QUEUES;

const REVIEW_FLAGS = ["LOW_RESOLUTION", "PAYMENT_MISMATCH"];
const REFUND_FLAGS = ["PAID_AFTER_CANCEL", "DUPLICATE_PAYMENT"];

export function queueOf(o: Order): QueueKey | null {
  const owed = o.amountPaid - o.amountRefunded;
  if (o.flags.some((f) => REFUND_FLAGS.includes(f)) && owed > 0 && o.status !== "PENDING_PAYMENT") {
    if (o.status === "CANCELLED" || o.flags.includes("DUPLICATE_PAYMENT")) return "refund";
  }
  if (o.status === "CANCELLED") return owed > 0 ? "refund" : null;
  if (o.status === "COMPLETED") return null;
  if (o.status === "PENDING_PAYMENT") return "unpaid";
  if (o.status === "PAID") {
    if (proofOpen(o)) return "proof";
    if (o.flags.some((f) => REVIEW_FLAGS.includes(f))) return "review";
    return o.partnerId ? "print" : "route";
  }
  if (o.status === "IN_PRODUCTION") return "production";
  if (o.status === "QC") return "qc";
  return "outgoing";
}

export function isOverdue(o: Order): string | null {
  if (o.proofStatus === "REQUESTED" && (Date.now() - o.updatedAt.getTime()) / 36e5 > PROOF_OVERDUE_HOURS) return "Proof unanswered 48h+ — call the customer";
  if (o.proofStatus === "CHANGES_REQUESTED") return "Customer asked for changes — send a new proof";
  if (o.status === "IN_PRODUCTION" && o.partnerDueAt && o.partnerDueAt.getTime() < Date.now()) return "Partner is past the due date";
  return null;
}
