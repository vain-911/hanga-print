/**
 * Order lifecycle rules. Pure functions — enforced on the server for every transition.
 *
 * PENDING_PAYMENT → PAID → IN_PRODUCTION → QC → (READY_FOR_PICKUP | OUT_FOR_DELIVERY) → COMPLETED
 * QC failure returns the order to IN_PRODUCTION. CANCELLED is possible before production starts.
 * Proof status runs alongside and only blocks production while a proof is open.
 */
export const ORDER_STATUSES = [
  "PENDING_PAYMENT", "PAID", "IN_PRODUCTION", "QC", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PROOF_STATUSES = ["NOT_REQUIRED", "REQUESTED", "CHANGES_REQUESTED", "APPROVED", "WAIVED"] as const;
export type ProofStatus = (typeof PROOF_STATUSES)[number];

export type OrderLike = {
  status: string;
  proofStatus: string;
  paymentStatus: string;
  partnerId: string | null;
  fulfillment: string;
};

export type Action =
  | "assign_partner" | "request_proof" | "waive_proof" | "start_production" | "send_to_qc"
  | "qc_pass" | "qc_fail" | "complete" | "cancel" | "refund";

export const proofOpen = (o: Pick<OrderLike, "proofStatus">) => o.proofStatus === "REQUESTED" || o.proofStatus === "CHANGES_REQUESTED";

/** Returns null if allowed, otherwise a human-readable reason. */
export function canDo(o: OrderLike, action: Action): string | null {
  const s = o.status as OrderStatus;
  switch (action) {
    case "assign_partner":
      return ["PAID", "IN_PRODUCTION", "QC"].includes(s) ? null : "Partners can be assigned to paid orders before dispatch.";
    case "request_proof":
      return s === "PAID" ? (proofOpen(o) ? "A proof is already waiting for the customer." : null) : "Proofs can only be requested before production starts.";
    case "waive_proof":
      return proofOpen(o) ? null : "There is no open proof to waive.";
    case "start_production":
      if (s !== "PAID") return "Only paid orders that have not started can go into production.";
      if (o.paymentStatus !== "PAID") return "Payment is not confirmed.";
      if (!o.partnerId) return "Assign a printing partner first.";
      if (proofOpen(o)) return "Waiting for the customer to approve the proof (or waive it).";
      return null;
    case "send_to_qc":
      return s === "IN_PRODUCTION" ? null : "Only orders in production can be sent to quality check.";
    case "qc_pass":
    case "qc_fail":
      return s === "QC" ? null : "The order is not in quality check.";
    case "complete":
      return s === "READY_FOR_PICKUP" || s === "OUT_FOR_DELIVERY" ? null : "Only dispatched or ready-for-pickup orders can be completed.";
    case "cancel":
      return ["PENDING_PAYMENT", "PAID"].includes(s) ? null : "Orders can only be cancelled before production starts.";
    case "refund":
      return o.paymentStatus === "PAID" || o.paymentStatus === "PARTIALLY_REFUNDED" ? null : "Nothing has been captured to refund.";
  }
}

export function nextAfterQcPass(o: OrderLike): OrderStatus {
  return o.fulfillment === "PICKUP" ? "READY_FOR_PICKUP" : "OUT_FOR_DELIVERY";
}

/** Customer-facing status (one simple line). Internal states are folded together. */
export function customerStatus(o: Pick<OrderLike, "status" | "proofStatus">): { label: string; tone: "neutral" | "info" | "warn" | "success" | "danger"; step: number } {
  if (o.status === "CANCELLED") return { label: "Cancelled", tone: "danger", step: -1 };
  if (o.status === "PENDING_PAYMENT") return { label: "Awaiting payment", tone: "warn", step: 0 };
  if (o.proofStatus === "REQUESTED") return { label: "Action needed: review your proof", tone: "warn", step: 1 };
  if (o.proofStatus === "CHANGES_REQUESTED") return { label: "Waiting for an updated proof", tone: "info", step: 1 };
  switch (o.status as OrderStatus) {
    case "PAID": return { label: "Order confirmed", tone: "info", step: 1 };
    case "IN_PRODUCTION": return { label: "Printing", tone: "info", step: 2 };
    case "QC": return { label: "Quality check", tone: "info", step: 2 };
    case "READY_FOR_PICKUP": return { label: "Ready for pickup", tone: "success", step: 3 };
    case "OUT_FOR_DELIVERY": return { label: "Out for delivery", tone: "success", step: 3 };
    case "COMPLETED": return { label: "Delivered", tone: "success", step: 4 };
  }
  return { label: o.status, tone: "neutral", step: 0 };
}

export const ADMIN_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAID: "Paid · to route",
  IN_PRODUCTION: "In production",
  QC: "Quality check",
  READY_FOR_PICKUP: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};
export const PROOF_LABEL: Record<ProofStatus, string> = {
  NOT_REQUIRED: "Not required",
  REQUESTED: "Awaiting customer",
  CHANGES_REQUESTED: "Customer asked for changes",
  APPROVED: "Approved",
  WAIVED: "Waived",
};
