// Instance Drizzle + pool mysql2 — une seule source de connexion.
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const rawUrl = process.env.DATABASE_URL ?? "";
const building = process.env.NEXT_PHASE === "phase-production-build";
if (!rawUrl && !building) {
  throw new Error("DATABASE_URL manquant. Configurez la variable d'environnement sur Vercel.");
}
if (/aivencloud\.com/i.test(rawUrl) && !building) {
  throw new Error(
    "DATABASE_URL pointe encore vers Aiven (ancien). Remplacez-la par l'URI TiDB Cloud (/test) dans Vercel > Settings > Environment Variables, puis Redeploy."
  );
}
const databaseUrl = (rawUrl || "mysql://build:build@127.0.0.1:3306/build").replace(/\?.*$/, "");
const useSsl = /tidbcloud|aivencloud/i.test(rawUrl) || process.env.DB_SSL === "true";

const pool = mysql.createPool({
  uri: databaseUrl,
  connectionLimit: 5,
  ...(useSsl ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } } : {}),
});

export const db = drizzle(pool, { schema, mode: "default" });
export { pool };
