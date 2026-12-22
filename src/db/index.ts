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

let ensured: Promise<void> | null = null;
export function ensureDb() {
  ensured ??= (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS accounts (id text PRIMARY KEY, email text UNIQUE NOT NULL, hash text NOT NULL, name text NOT NULL, avatar text NOT NULL, bio text NOT NULL, prefs jsonb NOT NULL, phone text UNIQUE, provider text NOT NULL DEFAULT 'email', verified bigint NOT NULL DEFAULT 0, "twoFactor" bigint NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS codes (phone text PRIMARY KEY, code text NOT NULL, expires bigint NOT NULL, tries integer NOT NULL DEFAULT 0, extra text NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS devices (id text PRIMARY KEY, uid text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, agent text NOT NULL, current bigint NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions (id text PRIMARY KEY, uid text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires bigint NOT NULL);
      CREATE TABLE IF NOT EXISTS items (id text PRIMARY KEY, uid text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, kind text NOT NULL, target text NOT NULL, body text NOT NULL, media text NOT NULL, options jsonb NOT NULL, time bigint NOT NULL);
      CREATE TABLE IF NOT EXISTS media_files (id text PRIMARY KEY, uid text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, created bigint NOT NULL);
    `);
  })();
  return ensured;
}
