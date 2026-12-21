"use client";
import { useEffect, useState, type FormEvent } from "react";
import { safeNext } from "@/lib/session";
import { Logo } from "./Logo";
import { Button } from "./ui";

/** One-off family sign-in for this device. */
export function SignIn() {
  const [passcode, setPasscode] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const go = () => window.location.replace(safeNext(new URLSearchParams(window.location.search).get("next")));

  // Already signed in (or sign-in is not switched on): go straight in
  useEffect(() => {
    fetch("/api/session", { headers: { "x-riffquest": "1" } })
      .then((r) => r.json())
      .then((b) => b.signedIn && go())
      .catch(() => undefined);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json", "x-riffquest": "1" }, body: JSON.stringify({ passcode }) });
      if (res.ok) return go();
      setError((await res.json().catch(() => ({}))).error ?? "Couldn’t sign in. Try again.");
    } catch {
      setError("No connection. Check the Wi-Fi and try again.");
    }
    setBusy(false);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <Logo />
      <h1 className="display mt-8 text-5xl text-bone">Family passcode</h1>
      <p className="mt-2 text-steel">Type it once and this device stays signed in for a year.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {/* Hidden username lets password managers save the passcode */}
        <input type="text" name="username" autoComplete="username" value="RiffQuest family" readOnly hidden />
        <label className="block text-sm font-semibold text-steel" htmlFor="passcode">
          Passcode
        </label>
        <div className="flex gap-2">
          <input
            id="passcode"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            className="focus-ring h-14 w-full min-w-0 rounded-2xl border border-white/10 bg-stage-950 px-4 text-xl text-bone"
            data-testid="passcode"
          />
          <Button size="lg" onClick={() => setShow((s) => !s)} aria-pressed={show}>
            {show ? "Hide" : "Show"}
          </Button>
        </div>
        {error && (
          <p className="font-semibold text-blaze-light" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || !passcode.trim()} className="focus-ring h-[4.5rem] w-full rounded-2xl bg-neon text-2xl font-semibold text-stage-950 shadow-glow-neon disabled:opacity-40" data-testid="signin">
          {busy ? "Checking…" : "Let’s play"}
        </button>
      </form>
    </main>
  );
}
