import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Production: DATABASE_URL = Supabase "Transaction pooler" connection string (port 6543).
 * Local development / tests: leave it empty to use embedded PGlite (Postgres in WASM) in ./.data/pglite.
 */
export function createDb() {
  const url = process.env.DATABASE_URL;
  if (url) {
    // Supavisor transaction mode does not support prepared statements.
    const client = postgres(url, { prepare: false, max: Number(process.env.DB_POOL_MAX || 5), idle_timeout: 20 });
    return drizzlePg(client, { schema }) as unknown as ReturnType<typeof drizzleLite<typeof schema>>;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  return drizzleLite(new PGlite(process.env.PGLITE_DIR || "./.data/pglite"), { schema });
}
export type DB = ReturnType<typeof createDb>;
