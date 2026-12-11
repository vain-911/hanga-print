import { describe, it, expect } from "vitest";
import { canDo, customerStatus, nextAfterQcPass } from "../src/lib/orders/state";
import { unitPrice, orderTotals } from "../src/lib/pricing";
import { normalizeRwPhone } from "../src/lib/phone";

const base = { status: "PAID", proofStatus: "NOT_REQUIRED", paymentStatus: "PAID", partnerId: "p1", fulfillment: "DELIVERY" };

describe("production gates", () => {
  it("allows production when paid, routed and no open proof", () => {
    expect(canDo(base, "start_production")).toBeNull();
  });
  it("blocks production without a partner", () => {
    expect(canDo({ ...base, partnerId: null }, "start_production")).toMatch(/partner/i);
  });
  it("blocks production while a proof is open", () => {
    expect(canDo({ ...base, proofStatus: "REQUESTED" }, "start_production")).toMatch(/proof/i);
    expect(canDo({ ...base, proofStatus: "CHANGES_REQUESTED" }, "start_production")).toMatch(/proof/i);
  });
  it("allows production after approval or waiver", () => {
    expect(canDo({ ...base, proofStatus: "APPROVED" }, "start_production")).toBeNull();
    expect(canDo({ ...base, proofStatus: "WAIVED" }, "start_production")).toBeNull();
  });
  it("blocks production when unpaid", () => {
    expect(canDo({ ...base, status: "PENDING_PAYMENT", paymentStatus: "UNPAID" }, "start_production")).not.toBeNull();
  });
  it("only requests proofs before production", () => {
    expect(canDo(base, "request_proof")).toBeNull();
    expect(canDo({ ...base, status: "IN_PRODUCTION" }, "request_proof")).not.toBeNull();
    expect(canDo({ ...base, proofStatus: "REQUESTED" }, "request_proof")).not.toBeNull();
  });
  it("dispatch path depends on fulfilment", () => {
    expect(nextAfterQcPass(base)).toBe("OUT_FOR_DELIVERY");
    expect(nextAfterQcPass({ ...base, fulfillment: "PICKUP" })).toBe("READY_FOR_PICKUP");
  });
  it("cannot cancel after production starts", () => {
    expect(canDo({ ...base, status: "IN_PRODUCTION" }, "cancel")).not.toBeNull();
  });
  it("shows proof action to customer", () => {
    expect(customerStatus({ ...base, proofStatus: "REQUESTED" }).label).toMatch(/proof/i);
  });
});

describe("pricing", () => {
  const tee = { basePrice: 12500, printAreas: [
    { side: "front", label: "Front", extraFee: 0 }, { side: "back", label: "Back", extraFee: 2500 },
  ] as never };
  it("adds back print fee only when back is decorated", () => {
    expect(unitPrice(tee, ["front"]).unit).toBe(12500);
    expect(unitPrice(tee, ["front", "back"]).unit).toBe(15000);
  });
  it("totals", () => {
    expect(orderTotals([{ unit: 15000, quantity: 2 }], 2000)).toEqual({ subtotal: 30000, deliveryFee: 2000, total: 32000 });
  });
});

describe("phone", () => {
  it("normalises Rwandan numbers", () => {
    expect(normalizeRwPhone("0788 412 908")).toBe("+250788412908");
    expect(normalizeRwPhone("+250 72 345 6789")).toBe("+250723456789");
    expect(normalizeRwPhone("0712345678")).toBeNull();
    expect(normalizeRwPhone("12345")).toBeNull();
  });
});
