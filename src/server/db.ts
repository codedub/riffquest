import "server-only";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Database connection, created on first use.
 * DATABASE_URL:
 *   postgres://user:pass@host:5432/db   production (Docker Compose)
 *   pglite:memory | pglite:./.data/db   embedded Postgres for local dev and tests
 *   unset                               no server storage; the app works device-only
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = PgDatabase<PgQueryResultHKT, typeof schema, any>;

let dbPromise: Promise<Db> | null = null;

export function databaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb(): Promise<Db> {
  if (!dbPromise) dbPromise = connect(process.env.DATABASE_URL ?? "");
  return dbPromise;
}

async function connect(url: string): Promise<Db> {
  if (!url) throw new Error("DATABASE_URL is not set");
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const target = url.slice("pglite:".length);
    const client = target === "memory" ? new PGlite() : new PGlite(target);
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: migrationsFolder() });
    return db as unknown as Db;
  }
  const postgres = (await import("postgres")).default;
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const client = postgres(url, { max: 5, idle_timeout: 30 });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: migrationsFolder() });
  return db as unknown as Db;
}

function migrationsFolder(): string {
  return process.env.MIGRATIONS_DIR ?? `${process.cwd()}/drizzle`;
}
