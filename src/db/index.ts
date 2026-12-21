import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);

/* Added: create tables on first boot so a fresh Postgres works immediately */
pool
  .query(
    `CREATE TABLE IF NOT EXISTS accounts (id text PRIMARY KEY, email text UNIQUE, password text, profile jsonb NOT NULL, token text);
     CREATE TABLE IF NOT EXISTS records (id text PRIMARY KEY, uid text NOT NULL, kind text NOT NULL, target text NOT NULL, time bigint NOT NULL, data jsonb NOT NULL);
     CREATE TABLE IF NOT EXISTS files (id text PRIMARY KEY, body text NOT NULL, mime text NOT NULL);`,
  )
  .catch((e) => console.error("table setup failed", e));
