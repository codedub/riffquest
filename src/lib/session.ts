/**
 * Family sign-in. One passcode for the household, entered once per device and
 * remembered for a year in an HTTP-only cookie. It replaces the browser's
 * password pop-up (basic auth at the proxy), which iPads ask for again and again.
 *
 * Off unless FAMILY_PASSCODE is set on the server. Uses Web Crypto only, so the
 * same code runs in middleware and in API routes.
 */
export const SESSION_COOKIE = "rq_session";
export const SESSION_DAYS = 365;
export const MIN_PASSCODE_LENGTH = 8;

const enc = new TextEncoder();

export function familyPasscode(): string | null {
  const p = process.env.FAMILY_PASSCODE?.trim();
  return p ? p : null;
}

export function signInRequired(): boolean {
  return familyPasscode() !== null;
}

export function passcodeUsable(p: string | null): p is string {
  return Boolean(p && p.length >= MIN_PASSCODE_LENGTH);
}

function b64url(buf: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The signing key comes from the passcode, so changing the passcode signs every device out. */
async function key(passcode: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(`riffquest-session-v1:${passcode}`));
  return crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function createSession(passcode: string, now = Date.now()): Promise<string> {
  const body = `v1.${now + SESSION_DAYS * 86_400_000}`;
  const sig = await crypto.subtle.sign("HMAC", await key(passcode), enc.encode(body));
  return `${body}.${b64url(sig)}`;
}

export async function validSession(token: string | undefined, passcode: string, now = Date.now()): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const expires = Number(parts[1]);
  if (!Number.isFinite(expires) || expires < now) return false;
  try {
    return await crypto.subtle.verify("HMAC", await key(passcode), fromB64url(parts[2]), enc.encode(`${parts[0]}.${parts[1]}`));
  } catch {
    return false;
  }
}

/** Compares digests, so timing does not reveal how much of a guess was right. */
export async function passcodeMatches(guess: string, passcode: string): Promise<boolean> {
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(guess.trim())), crypto.subtle.digest("SHA-256", enc.encode(passcode))]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Only same-site paths are allowed as the place to go after signing in. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.startsWith("/signin") || next.startsWith("/api/")) return "/";
  return next;
}

/** Failed-attempt limiter: per device address and across everyone, so the passcode cannot be guessed by brute force. */
export class AttemptLimiter {
  private perKey = new Map<string, number[]>();
  private all: number[] = [];
  constructor(
    private perKeyMax = 8,
    private perKeyWindowMs = 15 * 60_000,
    private globalMax = 40,
    private globalWindowMs = 60 * 60_000,
  ) {}

  /** Milliseconds to wait before another try is allowed (0 = go ahead). */
  blockedFor(k: string, now = Date.now()): number {
    const mine = (this.perKey.get(k) ?? []).filter((t) => now - t < this.perKeyWindowMs);
    this.perKey.set(k, mine);
    this.all = this.all.filter((t) => now - t < this.globalWindowMs);
    if (mine.length >= this.perKeyMax) return mine[0] + this.perKeyWindowMs - now;
    if (this.all.length >= this.globalMax) return this.all[0] + this.globalWindowMs - now;
    return 0;
  }

  fail(k: string, now = Date.now()): void {
    this.perKey.set(k, [...(this.perKey.get(k) ?? []), now]);
    this.all.push(now);
    if (this.perKey.size > 5000) this.perKey.clear();
  }

  clear(k: string): void {
    this.perKey.delete(k);
  }
}
