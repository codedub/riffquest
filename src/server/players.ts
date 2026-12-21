import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { players } from "./schema";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = PgDatabase<PgQueryResultHKT, any, any>;

/** Upper bound on one player's saved state (runs are capped at 300 on the device). */
export const MAX_STATE_BYTES = 512 * 1024;

export const NameSchema = z.string().trim().min(1).max(20);
export const AvatarSchema = z.string().regex(/^[a-z-]{1,20}$/);
/** The state is the app's own JSON. Checked for shape at the top level and for size. */
export const StateSchema = z
  .object({
    profile: z.record(z.string(), z.unknown()).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
    progress: z.record(z.string(), z.unknown()).optional(),
    dad: z.record(z.string(), z.unknown()).optional(),
    updatedAt: z.string().max(40).optional(),
  })
  .strict()
  .refine((s) => JSON.stringify(s).length <= MAX_STATE_BYTES, { message: "State too large" });

export type PlayerState = z.infer<typeof StateSchema>;

export interface PlayerSummary {
  id: string;
  name: string;
  avatar: string;
  xp: number;
  updatedAt: string;
}

export async function listPlayers(db: AnyDb): Promise<PlayerSummary[]> {
  const rows = await db
    .select({ id: players.id, name: players.name, avatar: players.avatar, xp: sql<number>`coalesce((${players.state}->'progress'->>'xp')::int, 0)`, updatedAt: players.updatedAt })
    .from(players)
    .orderBy(desc(players.updatedAt));
  return rows.map((r) => ({ ...r, xp: Number(r.xp), updatedAt: r.updatedAt.toISOString() }));
}

export async function createPlayer(db: AnyDb, input: { name: string; avatar: string; state: PlayerState }) {
  const [row] = await db.insert(players).values({ name: input.name, avatar: input.avatar, state: input.state }).returning();
  return { id: row.id, version: row.version, state: row.state as PlayerState };
}

export async function getPlayer(db: AnyDb, id: string) {
  const [row] = await db.select().from(players).where(eq(players.id, id));
  return row ? { id: row.id, name: row.name, avatar: row.avatar, version: row.version, state: row.state as PlayerState } : null;
}

export type SaveResult =
  | { ok: true; version: number }
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "conflict"; version: number; state: PlayerState };

/** Save only if nobody else saved since `baseVersion`; otherwise return the newer state to merge. */
export async function savePlayer(db: AnyDb, id: string, baseVersion: number, input: { name: string; avatar: string; state: PlayerState }): Promise<SaveResult> {
  const [row] = await db
    .update(players)
    .set({ name: input.name, avatar: input.avatar, state: input.state, version: sql`${players.version} + 1`, updatedAt: new Date() })
    .where(and(eq(players.id, id), eq(players.version, baseVersion)))
    .returning({ version: players.version });
  if (row) return { ok: true, version: row.version };
  const current = await getPlayer(db, id);
  if (!current) return { ok: false, reason: "not-found" };
  return { ok: false, reason: "conflict", version: current.version, state: current.state };
}

export async function deletePlayer(db: AnyDb, id: string): Promise<boolean> {
  const rows = await db.delete(players).where(eq(players.id, id)).returning({ id: players.id });
  return rows.length > 0;
}
