import { desc, eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { customRiffs } from "./schema";
import { RiffSchema, type Riff } from "../lib/lesson/schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = PgDatabase<PgQueryResultHKT, any, any>;

export interface StoredRiff {
  id: string;
  riff: Riff;
  published: boolean;
  updatedAt: string;
}

const toStored = (r: typeof customRiffs.$inferSelect): StoredRiff => ({ id: r.id, riff: r.riff as Riff, published: r.published, updatedAt: r.updatedAt.toISOString() });

export async function listRiffs(db: AnyDb): Promise<StoredRiff[]> {
  return (await db.select().from(customRiffs).orderBy(desc(customRiffs.updatedAt))).map(toStored);
}

/** Create or replace. The riff is validated against schema v1; ids must start with "custom-". */
export async function saveRiff(db: AnyDb, input: unknown, published: boolean): Promise<StoredRiff> {
  const riff = RiffSchema.parse(input);
  if (!riff.id.startsWith("custom-")) throw new Error("Custom riff ids start with custom-");
  const [row] = await db
    .insert(customRiffs)
    .values({ id: riff.id, riff, published })
    .onConflictDoUpdate({ target: customRiffs.id, set: { riff, published, updatedAt: new Date() } })
    .returning();
  return toStored(row);
}

export async function deleteRiff(db: AnyDb, id: string): Promise<boolean> {
  return (await db.delete(customRiffs).where(eq(customRiffs.id, id)).returning({ id: customRiffs.id })).length > 0;
}
