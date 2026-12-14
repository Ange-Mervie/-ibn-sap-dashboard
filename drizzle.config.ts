import { defineConfig } from "drizzle-kit";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const rawUrl = process.env.DATABASE_URL ?? "";
const databaseUrl = rawUrl.replace(/\?.*$/, "");
const useSsl = /tidbcloud|aivencloud/i.test(rawUrl) || process.env.DB_SSL === "true";

export default defineConfig({
  dialect: "mysql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: databaseUrl,
    ssl: useSsl ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined,
  },
});
