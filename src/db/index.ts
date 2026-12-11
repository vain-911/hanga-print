import "server-only";
import { createDb, type DB } from "./client";

const g = globalThis as unknown as { __hhdb?: DB };

// Next.js imports route modules in parallel during a build. Open the database
// on first use so those imports do not each open the same local PGlite directory.
export const db = new Proxy({} as DB, {
  get(_target, property) {
    const connection = g.__hhdb ??= createDb();
    const value = Reflect.get(connection, property, connection);
    return typeof value === "function" ? value.bind(connection) : value;
  },
});
export * as t from "./schema";
