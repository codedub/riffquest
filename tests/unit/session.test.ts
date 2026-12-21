import { afterEach, describe, expect, it } from "vitest";
import { AttemptLimiter, createSession, familyPasscode, passcodeMatches, passcodeUsable, safeNext, signInRequired, validSession } from "@/lib/session";

const PASS = "purple-guitar-42";

describe("family sign-in", () => {
  afterEach(() => delete process.env.FAMILY_PASSCODE);

  it("is off until a passcode is set on the server", () => {
    expect(signInRequired()).toBe(false);
    process.env.FAMILY_PASSCODE = "  ";
    expect(signInRequired()).toBe(false);
    process.env.FAMILY_PASSCODE = PASS;
    expect(familyPasscode()).toBe(PASS);
  });
  it("refuses short passcodes", () => {
    expect(passcodeUsable("abc")).toBe(false);
    expect(passcodeUsable(PASS)).toBe(true);
  });
  it("accepts its own session for a year and nothing else", async () => {
    const now = Date.UTC(2026, 11, 21);
    const token = await createSession(PASS, now);
    expect(await validSession(token, PASS, now + 364 * 86_400_000)).toBe(true);
    expect(await validSession(token, PASS, now + 366 * 86_400_000)).toBe(false);
    expect(await validSession(token, "another-passcode", now)).toBe(false); // changing the passcode signs devices out
    expect(await validSession(undefined, PASS, now)).toBe(false);
    expect(await validSession("v1.99999999999999.AAAA", PASS, now)).toBe(false);
    const [v, exp, sig] = token.split(".");
    expect(await validSession(`${v}.${Number(exp) + 1}.${sig}`, PASS, now)).toBe(false); // tampered expiry
  });
  it("checks the passcode exactly, ignoring stray spaces", async () => {
    expect(await passcodeMatches(` ${PASS} `, PASS)).toBe(true);
    expect(await passcodeMatches("purple-guitar-43", PASS)).toBe(false);
    expect(await passcodeMatches("", PASS)).toBe(false);
  });
  it("only returns to pages on this site", () => {
    expect(safeNext("/learn/w1-meet-your-guitar?step=2")).toBe("/learn/w1-meet-your-guitar?step=2");
    for (const bad of ["//evil.example", "https://evil.example", "/\\evil", "/signin", "/api/players", null, ""]) expect(safeNext(bad)).toBe("/");
  });
  it("blocks guessing: 8 wrong tries per device, 40 an hour overall", () => {
    const l = new AttemptLimiter();
    for (let i = 0; i < 8; i++) {
      expect(l.blockedFor("a", i)).toBe(0);
      l.fail("a", i);
    }
    expect(l.blockedFor("a", 10)).toBeGreaterThan(0);
    expect(l.blockedFor("b", 10)).toBe(0);
    expect(l.blockedFor("a", 16 * 60_000)).toBe(0);
    const g = new AttemptLimiter();
    for (let i = 0; i < 40; i++) g.fail(`ip${i}`, i);
    expect(g.blockedFor("fresh", 100)).toBeGreaterThan(0);
  });
});
