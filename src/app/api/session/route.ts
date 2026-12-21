import type { NextRequest } from "next/server";
import { AttemptLimiter, SESSION_COOKIE, SESSION_DAYS, createSession, familyPasscode, passcodeMatches, passcodeUsable, validSession } from "@/lib/session";
import { badWrite, clientKey, json, readJson } from "@/server/guard";

export const dynamic = "force-dynamic";

const limiter = new AttemptLimiter();

/** Whether this device needs to sign in. */
export async function GET(req: NextRequest) {
  const passcode = familyPasscode();
  if (passcode === null) return json({ required: false, signedIn: true });
  return json({ required: true, signedIn: passcodeUsable(passcode) && (await validSession(req.cookies.get(SESSION_COOKIE)?.value, passcode)) });
}

export async function POST(req: NextRequest) {
  const blocked = badWrite(req);
  if (blocked) return blocked;
  const passcode = familyPasscode();
  if (passcode === null) return json({ ok: true });
  if (!passcodeUsable(passcode)) return json({ error: "The family passcode on the server is too short. Ask Dad to set a longer one." }, 503);
  const who = clientKey(req);
  const wait = limiter.blockedFor(who);
  if (wait > 0) return json({ error: `Too many tries. Wait ${Math.ceil(wait / 60_000)} minute${Math.ceil(wait / 60_000) === 1 ? "" : "s"} and try again.` }, 429);
  let guess = "";
  try {
    const body = (await readJson(req, 1_000)) as { passcode?: unknown };
    if (typeof body.passcode === "string") guess = body.passcode.slice(0, 200);
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (!(await passcodeMatches(guess, passcode))) {
    limiter.fail(who);
    await new Promise((r) => setTimeout(r, 400)); // slows guessing
    return json({ error: "That passcode is not right. Check with Dad." }, 401);
  }
  limiter.clear(who);
  const res = json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSession(passcode), {
    httpOnly: true,
    sameSite: "lax",
    secure: req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return res;
}

/** Sign this device out. */
export async function DELETE(req: NextRequest) {
  const blocked = badWrite(req);
  if (blocked) return blocked;
  const res = json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
