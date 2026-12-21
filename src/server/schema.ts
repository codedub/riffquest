import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * One row per player (e.g. Eoin, and later his brother). `state` holds the
 * same JSON the app keeps on the device (profile, settings, progress, Dad Mode),
 * so the device works offline and syncs when it can. `version` gives
 * optimistic concurrency: a write must name the version it was based on.
 */
export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  avatar: text("avatar").notNull().default("bolt"),
  state: jsonb("state").notNull().default({}),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PlayerRow = typeof players.$inferSelect;
