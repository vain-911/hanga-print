/* Creates/updates the schema and seeds starter data. Safe to run repeatedly. */
import { config } from "dotenv";
import { migrate as migrateLite } from "drizzle-orm/pglite/migrator";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { createDb } from "./client";
import * as t from "./schema";
import { newId } from "../lib/ids";
import { mkdirSync } from "fs";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  if (!process.env.DATABASE_URL) mkdirSync("./.data", { recursive: true });
  const db = createDb();
  if (process.env.DATABASE_URL) {
    // Supabase: the schema is managed by supabase/migrations (applied with the Supabase CLI / dashboard).
    console.log("• Supabase mode: skipping schema migration (see supabase/migrations)");
  } else {
    await migrateLite(db, { migrationsFolder: "./drizzle" });
    console.log("✓ local schema up to date");
  }

  const TEE_COLORS = [
    { key: "white", name: "White", hex: "#FAFAFA" },
    { key: "black", name: "Black", hex: "#26272B" },
    { key: "cobalt", name: "Cobalt Blue", hex: "#2448D8" },
    { key: "maroon", name: "Maroon", hex: "#7A1F2B" },
    { key: "sand", name: "Sand", hex: "#D9C9A8" },
  ];
  const seedProducts: (typeof t.products.$inferInsert)[] = [
    {
      id: "prd_tee", slug: "classic-tee", name: "Classic Cotton Tee", kind: "tee", sort: 1,
      tagline: "Soft everyday tee, printed full colour",
      description: "Unisex crew-neck T-shirt. Full-colour print on the front included; add a back print for a small fee. Fabric weight and exact print dimensions are confirmed with our production partners.",
      basePrice: 12500, image: "/mockups/tee-front-cobalt.webp", leadTime: "2–3 working days in Kigali",
      colors: TEE_COLORS, sizes: ["S", "M", "L", "XL", "XXL"],
      printAreas: [
        { side: "front", label: "Front", mockup: "/mockups/tee-front", rect: { x: 296, y: 214, w: 214, h: 275 }, widthCm: 28, heightCm: 36, extraFee: 0 },
        { side: "back", label: "Back", mockup: "/mockups/tee-back", rect: { x: 292, y: 150, w: 216, h: 278 }, widthCm: 28, heightCm: 36, extraFee: 2500 },
      ],
    },
    {
      id: "prd_mug", slug: "ceramic-mug", name: "Ceramic Mug", kind: "mug", sort: 2,
      tagline: "11oz mug for gifts and teams",
      description: "Classic 11oz ceramic mug, printed on the side facing you when held in the right hand. Dishwasher-safe finish to be confirmed with the production partner.",
      basePrice: 6500, image: "/mockups/mug-front-white.webp", leadTime: "1–2 working days in Kigali",
      colors: [{ key: "white", name: "White", hex: "#FAFAFA" }, { key: "black", name: "Black", hex: "#2A2B2F" }],
      sizes: [],
      printAreas: [
        { side: "front", label: "Print side", mockup: "/mockups/mug-front", rect: { x: 222, y: 290, w: 256, h: 228 }, widthCm: 9, heightCm: 8, extraFee: 0 },
      ],
    },
  ];
  for (const p of seedProducts) {
    const existing = await db.select().from(t.products).where(eq(t.products.id, p.id!));
    if (!existing.length) await db.insert(t.products).values(p);
    else await db.update(t.products).set({ printAreas: p.printAreas, colors: p.colors }).where(eq(t.products.id, p.id!));
  }
  console.log("✓ products");

  const email = (process.env.ADMIN_EMAIL || "admin@hangaprint.rw").toLowerCase();
  const pwd = process.env.ADMIN_PASSWORD || "ChangeMe123!";
  const admins = await db.select().from(t.adminUsers).where(eq(t.adminUsers.email, email));
  if (!admins.length) {
    // In Supabase mode the password lives in Supabase Auth; this row only grants operator access.
    const passwordHash = process.env.NEXT_PUBLIC_SUPABASE_URL ? null : await bcrypt.hash(pwd, 10);
    await db.insert(t.adminUsers).values({ id: newId("adm"), email, name: "Operations", passwordHash });
    console.log(`✓ operator ${email} added`);
  }

  const settings: Record<string, unknown> = {
    deliveryFee: 2000,
    pickupLocation: "HangaPrint pickup point, Kigali (address to be confirmed)",
    deliveryNote: "Kigali only (Gasabo, Kicukiro, Nyarugenge).",
  };
  for (const [key, value] of Object.entries(settings)) {
    await db.insert(t.settings).values({ key, value }).onConflictDoNothing();
  }

  const partnerCount = await db.select().from(t.partners);
  if (!partnerCount.length && !process.env.DATABASE_URL && process.env.SEED_DEMO_PARTNERS !== "false") {
    await db.insert(t.partners).values([
      { id: newId("ptn"), name: "Demo Partner A (DTF apparel)", contactName: "—", phone: "", location: "Nyarugenge", capabilities: ["DTF", "Tees"], notes: "Placeholder — replace with a real partner." },
      { id: newId("ptn"), name: "Demo Partner B (sublimation)", contactName: "—", phone: "", location: "Kicukiro", capabilities: ["Sublimation", "Mugs"], notes: "Placeholder — replace with a real partner." },
    ]);
    console.log("✓ demo partners");
  }
  console.log("Setup complete.");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
