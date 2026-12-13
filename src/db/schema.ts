import {
  pgTable, text, integer, boolean, timestamp, jsonb, serial, uniqueIndex, index,
} from "drizzle-orm/pg-core";

const id = () => text("id").primaryKey();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** Print area on a mockup (800x800 coordinate space) and its physical size. */
export type PrintArea = {
  side: "front" | "back";
  label: string;
  mockup: string; // path prefix, e.g. /mockups/tee-front  (colour suffix appended)
  rect: { x: number; y: number; w: number; h: number };
  widthCm: number;
  heightCm: number;
  extraFee: number; // RWF added per unit when this side has artwork (front usually 0)
};
export type ColorOption = { key: string; name: string; hex: string };

export const products = pgTable("products", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind").notNull(), // "tee" | "mug"
  tagline: text("tagline").notNull().default(""),
  description: text("description").notNull().default(""),
  basePrice: integer("base_price").notNull(), // RWF, includes front print
  colors: jsonb("colors").$type<ColorOption[]>().notNull(),
  sizes: jsonb("sizes").$type<string[]>().notNull(), // [] = one size
  printAreas: jsonb("print_areas").$type<PrintArea[]>().notNull(),
  leadTime: text("lead_time").notNull().default("2–3 days in Kigali"),
  image: text("image").notNull(),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  createdAt: createdAt(),
});

export const customers = pgTable("customers", {
  id: id(),
  phone: text("phone").notNull().unique(), // E.164 +2507XXXXXXXX
  name: text("name").notNull().default(""),
  createdAt: createdAt(),
  accountCreatedAt: timestamp("account_created_at", { withTimezone: true }),
  passwordHash: text("password_hash"),
  recoveryDigest: text("recovery_digest"),
  sessionVersion: integer("session_version").notNull().default(0),
});

export const otpCodes = pgTable("otp_codes", {
  id: id(),
  phone: text("phone").notNull(),
  purpose: text("purpose").$type<"checkout" | "enroll">(),
  codeHash: text("code_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("otp_phone_idx").on(t.phone)]);

export const customerAuthLimits = pgTable("customer_auth_limits", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export type DesignSide = {
  side: "front" | "back";
  sheet?: { widthCm: number; heightCm: number }; // full garment panel, including sleeves
  canvas: unknown; // fabric JSON
  printFile: string | null; // storage key of transparent print PNG
  preview: string | null; // storage key of mockup preview for this side
  hasArtwork: boolean;
  minDpi: number | null;
};
export type DesignChecks = { outOfBounds: boolean; lowResolution: boolean; minDpi: number | null };

export const designs = pgTable("designs", {
  id: id(),
  cartId: text("cart_id"),
  customerId: text("customer_id"),
  productId: text("product_id").notNull(),
  color: text("color").notNull(),
  sides: jsonb("sides").$type<DesignSide[]>().notNull(),
  preview: text("preview").notNull(), // storage key of mockup preview (front-most side)
  uploads: jsonb("uploads").$type<string[]>().notNull().default([]), // storage keys of original uploads
  checks: jsonb("checks").$type<DesignChecks>().notNull(),
  createdAt: createdAt(),
}, (t) => [index("designs_cart_idx").on(t.cartId), index("designs_customer_idx").on(t.customerId)]);

export const carts = pgTable("carts", { id: id(), createdAt: createdAt() });

export const cartItems = pgTable("cart_items", {
  id: id(),
  cartId: text("cart_id").notNull(),
  productId: text("product_id").notNull(),
  designId: text("design_id").notNull(),
  color: text("color").notNull(),
  size: text("size"),
  quantity: integer("quantity").notNull(),
  createdAt: createdAt(),
}, (t) => [index("cart_items_cart_idx").on(t.cartId)]);

export const orders = pgTable("orders", {
  id: id(),
  number: serial("number").notNull(),
  customerId: text("customer_id").notNull(),
  customerName: text("customer_name").notNull(),
  phone: text("phone").notNull(),
  status: text("status").notNull(), // see lib/orders/state.ts
  proofStatus: text("proof_status").notNull().default("NOT_REQUIRED"),
  paymentStatus: text("payment_status").notNull().default("UNPAID"), // UNPAID | PAID | REFUNDED | PARTIALLY_REFUNDED
  fulfillment: text("fulfillment").notNull(), // DELIVERY | PICKUP
  district: text("district"),
  addressLine: text("address_line"),
  addressNotes: text("address_notes"),
  subtotal: integer("subtotal").notNull(),
  deliveryFee: integer("delivery_fee").notNull(),
  total: integer("total").notNull(),
  amountPaid: integer("amount_paid").notNull().default(0),
  amountRefunded: integer("amount_refunded").notNull().default(0),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  printAsShownAccepted: boolean("print_as_shown").notNull(),
  policyVersion: text("policy_version").notNull(),
  accessToken: text("access_token").notNull(),
  idempotencyKey: text("idempotency_key").notNull(),
  // internal routing (never exposed to customers)
  partnerId: text("partner_id"),
  partnerCost: integer("partner_cost"),
  partnerDueAt: timestamp("partner_due_at", { withTimezone: true }),
  internalNotes: text("internal_notes").notNull().default(""),
  courierRef: text("courier_ref"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("orders_idem_idx").on(t.idempotencyKey), uniqueIndex("orders_number_idx").on(t.number), index("orders_customer_idx").on(t.customerId), index("orders_status_idx").on(t.status, t.createdAt)]);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: text("order_id").notNull(),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  designId: text("design_id").notNull(),
  color: text("color").notNull(),
  colorName: text("color_name").notNull(),
  size: text("size"),
  quantity: integer("quantity").notNull(),
  unitPrice: integer("unit_price").notNull(),
  lineTotal: integer("line_total").notNull(),
  priceBreakdown: jsonb("price_breakdown").$type<{ label: string; amount: number }[]>().notNull(),
}, (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_design_idx").on(t.designId)]);

export const payments = pgTable("payments", {
  id: id(),
  orderId: text("order_id").notNull(),
  provider: text("provider").notNull(),
  providerRef: text("provider_ref").notNull().unique(),
  phone: text("phone").notNull(),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull().default("RWF"),
  status: text("status").notNull(), // PENDING | SUCCEEDED | FAILED
  failureReason: text("failure_reason"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("payments_order_idx").on(t.orderId)]);

/** Every processed provider event, to make webhooks idempotent. */
export const paymentEvents = pgTable("payment_events", {
  id: id(),
  eventId: text("event_id").notNull().unique(),
  providerRef: text("provider_ref").notNull(),
  payload: jsonb("payload").notNull(),
  createdAt: createdAt(),
});

export const proofs = pgTable("proofs", {
  id: id(),
  orderId: text("order_id").notNull(),
  version: integer("version").notNull(),
  image: text("image").notNull(),
  note: text("note").notNull().default(""),
  status: text("status").notNull(), // PENDING | APPROVED | CHANGES_REQUESTED | SUPERSEDED | WAIVED
  customerComment: text("customer_comment"),
  createdAt: createdAt(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
}, (t) => [index("proofs_order_idx").on(t.orderId)]);

export const qcChecks = pgTable("qc_checks", {
  id: id(),
  orderId: text("order_id").notNull(),
  passed: boolean("passed").notNull(),
  notes: text("notes").notNull().default(""),
  photo: text("photo"),
  createdBy: text("created_by").notNull(),
  createdAt: createdAt(),
}, (t) => [index("qc_checks_order_idx").on(t.orderId)]);

export const refunds = pgTable("refunds", {
  id: id(),
  orderId: text("order_id").notNull(),
  amount: integer("amount").notNull(),
  reason: text("reason").notNull(),
  reference: text("reference").notNull().default(""),
  createdBy: text("created_by").notNull(),
  createdAt: createdAt(),
}, (t) => [index("refunds_order_idx").on(t.orderId)]);

export const orderEvents = pgTable("order_events", {
  id: id(),
  orderId: text("order_id").notNull(),
  type: text("type").notNull(),
  message: text("message").notNull(),
  actor: text("actor").notNull(), // "customer" | "system" | admin email
  visibleToCustomer: boolean("visible_to_customer").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("order_events_order_idx").on(t.orderId)]);

export const partners = pgTable("partners", {
  id: id(),
  name: text("name").notNull(),
  contactName: text("contact_name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  location: text("location").notNull().default(""),
  capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
  notes: text("notes").notNull().default(""),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const quoteRequests = pgTable("quote_requests", {
  id: id(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  organization: text("organization").notNull().default(""),
  product: text("product").notNull(),
  quantity: integer("quantity").notNull(),
  deadline: text("deadline").notNull().default(""),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("NEW"), // NEW | CONTACTED | QUOTED | WON | LOST
  createdAt: createdAt(),
}, (t) => [index("quotes_status_idx").on(t.status)]);

export const adminUsers = pgTable("admin_users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"), // only used in local mode; production uses Supabase Auth
  createdAt: createdAt(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Partner = typeof partners.$inferSelect;
export type Proof = typeof proofs.$inferSelect;
export type Design = typeof designs.$inferSelect;
