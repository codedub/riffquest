import type { NextRequest } from "next/server";
import { z } from "zod";
import { databaseConfigured, getDb } from "@/server/db";
import { AvatarSchema, MAX_STATE_BYTES, NameSchema, StateSchema, deletePlayer, getPlayer, savePlayer } from "@/server/players";
import { UUID, badWrite, json, rateLimited, readJson } from "@/server/guard";

export const dynamic = "force-dynamic";

const SaveSchema = z.object({ baseVersion: z.number().int().min(1), name: NameSchema, avatar: AvatarSchema, state: StateSchema });

type Ctx = { params: Promise<{ id: string }> };

async function precheck(req: NextRequest, ctx: Ctx, write: boolean) {
  const blocked = rateLimited(req) ?? (write ? badWrite(req) : null);
  if (blocked) return { error: blocked };
  if (!databaseConfigured()) return { error: json({ error: "Server storage is not configured" }, 503) };
  const { id } = await ctx.params;
  if (!UUID.test(id)) return { error: json({ error: "Not found" }, 404) };
  return { id };
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const p = await precheck(req, ctx, false);
  if ("error" in p) return p.error;
  const player = await getPlayer(await getDb(), p.id);
  return player ? json(player) : json({ error: "Not found" }, 404);
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const p = await precheck(req, ctx, true);
  if ("error" in p) return p.error;
  let body;
  try {
    body = SaveSchema.parse(await readJson(req, MAX_STATE_BYTES + 4096));
  } catch {
    return json({ error: "Invalid state" }, 400);
  }
  const r = await savePlayer(await getDb(), p.id, body.baseVersion, body);
  if (r.ok) return json({ version: r.version });
  if (r.reason === "not-found") return json({ error: "Not found" }, 404);
  return json({ error: "Conflict", version: r.version, state: r.state }, 409);
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const p = await precheck(req, ctx, true);
  if ("error" in p) return p.error;
  return (await deletePlayer(await getDb(), p.id)) ? json({ ok: true }) : json({ error: "Not found" }, 404);
}
