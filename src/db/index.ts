import "server-only";
import { createDb, type DB } from "./client";

const g = globalThis as unknown as { __hhdb?: DB };
export const db: DB = g.__hhdb ?? (g.__hhdb = createDb());
export * as t from "./schema";
