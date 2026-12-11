import { defineConfig } from "drizzle-kit";
const url = process.env.DATABASE_URL;
export default url
  ? defineConfig({ dialect: "postgresql", schema: "./src/db/schema.ts", dbCredentials: { url } })
  : defineConfig({ dialect: "postgresql", driver: "pglite", schema: "./src/db/schema.ts", dbCredentials: { url: "./.data/pglite" } });
