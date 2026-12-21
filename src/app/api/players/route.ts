import type { NextRequest } from "next/server";
import { z } from "zod";
import { databaseConfigured, getDb } from "@/server/db";
import { AvatarSchema, MAX_STATE_BYTES, NameSchema, StateSchema, createPlayer, listPlayers } from "@/server/players";
import { badWrite, json, rateLimited, readJson } from "@/server/guard";

export const dynamic = "force-dynamic";

const CreateSchema = z.object({ name: NameSchema, avatar: AvatarSchema.default("bolt"), state: StateSchema.default({}) });

export async function GET(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  if (!databaseConfigured()) return json({ error: "Server storage is not configured" }, 503);
  return json({ players: await listPlayers(await getDb()) });
}

export async function POST(req: NextRequest) {
  const blocked = rateLimited(req) ?? badWrite(req);
  if (blocked) return blocked;
  if (!databaseConfigured()) return json({ error: "Server storage is not configured" }, 503);
  let body;
  try {
    body = CreateSchema.parse(await readJson(req, MAX_STATE_BYTES + 4096));
  } catch {
    return json({ error: "Invalid player" }, 400);
  }
  const created = await createPlayer(await getDb(), body);
  return json(created, 201);
}
