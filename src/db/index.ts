// Instance Drizzle + pool mysql2 — une seule source de connexion.
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const rawUrl = process.env.DATABASE_URL ?? "";
const databaseUrl = rawUrl.replace(/\?.*$/, "");
const useSsl = /aivencloud|tidbcloud|ssl/i.test(rawUrl) || process.env.DB_SSL === "true";

const pool = mysql.createPool({
  uri: databaseUrl,
  connectionLimit: 5,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

export const db = drizzle(pool, { schema, mode: "default" });
export { pool };
