import "server-only";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Request checks shared by the API routes. Access to the whole site is already
 * limited by the family password at the Caddy proxy; these add defence in depth.
 */
const WINDOW_MS = 60_000;
const LIMIT = 120;
const hits = new Map<string, { n: number; reset: number }>();

export function clientKey(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

export function rateLimited(req: NextRequest): NextResponse | null {
  const key = clientKey(req);
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + WINDOW_MS });
    if (hits.size > 5000) hits.clear();
    return null;
  }
  h.n++;
  return h.n > LIMIT ? json({ error: "Too many requests" }, 429) : null;
}

/** Writes must come from the app itself: custom header plus same-origin check (CSRF protection). */
export function badWrite(req: NextRequest): NextResponse | null {
  if (req.headers.get("x-riffquest") !== "1") return json({ error: "Missing app header" }, 403);
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return json({ error: "Cross-origin write refused" }, 403);
  return null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readJson(req: NextRequest, maxBytes: number): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw new Error("Body too large");
  return JSON.parse(text);
}
