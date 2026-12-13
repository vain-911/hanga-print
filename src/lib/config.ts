export const BRAND = {
  name: "HangaPrint",
  tagline: "Your ideas. Your products. We handle the rest.",
  short: "Create it. Print it.",
  supportPhone: "+250 788 000 000",
  supportWhatsApp: "250788000000",
  city: "Kigali",
};
export const POLICY_VERSION = "2026-12-v1";
export const LOW_DPI_WARN = 150; // below this the order is flagged for review
export const LOW_DPI_BLOCK = 72; // below this add-to-cart is blocked
export const PRINT_DPI = 200; // export resolution for print files (capped for upload size)
export const PROOF_OVERDUE_HOURS = 48;
export const MAX_QTY_PER_LINE = 24; // bigger orders go through bulk quotes
export const KIGALI_DISTRICTS = ["Gasabo", "Kicukiro", "Nyarugenge"] as const;
export const APP_URL = process.env.APP_URL || "http://localhost:3000";
export const LOCAL_SMS_SANDBOX = !process.env.DATABASE_URL && !process.env.VERCEL &&
  APP_URL.startsWith("http://") && (process.env.SMS_PROVIDER || "console") === "console";
export const DEV_SHOW_OTP = LOCAL_SMS_SANDBOX && process.env.DEV_SHOW_OTP === "true";
