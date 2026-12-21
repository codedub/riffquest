"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { safeParseRiff } from "@/lib/lesson/schema";
import { slugId } from "@/lib/lesson/editor";
import { estimatedSeconds } from "@/lib/lesson/timeline";
import { deleteCustomRiff, refreshCustomRiffs, riffHref, useCustomRiffs } from "@/lib/store/customRiffs";
import { Button, Icon, LinkButton } from "../ui";
import { DRAFT_KEY } from "./RiffEditor";

export function RiffLibraryAdmin() {
  const riffs = useCustomRiffs();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    refreshCustomRiffs();
  }, []);

  const importFile = async (f: File) => {
    setError("");
    try {
      const data = JSON.parse(await f.text());
      const r = safeParseRiff({ ...data, id: typeof data.id === "string" && data.id.startsWith("custom-") ? data.id : slugId(data.title ?? "imported") });
      if (!r.success) return setError(`That file isn’t a valid RiffQuest riff: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}`);
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(r.data));
      window.location.href = "/dad/riffs/edit?import=1";
    } catch {
      setError("That file isn’t valid JSON.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-14 pt-4 sm:px-6">
      <header className="flex items-center gap-3">
        <Link href="/dad" className="focus-ring grid h-11 w-11 place-items-center rounded-xl text-steel hover:bg-white/5 hover:text-bone" aria-label="Back to Dad Mode">
          <Icon name="back" />
        </Link>
        <h1 className="display flex-1 text-4xl text-bone">Your riffs</h1>
      </header>
      <div className="flex flex-wrap gap-2">
        <LinkButton href="/dad/riffs/edit" variant="go" size="lg">
          + New riff
        </LinkButton>
        <Button size="lg" onClick={() => file.current?.click()}>
          Import JSON
        </Button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
      </div>
      {error && <p className="rounded-xl bg-blaze/10 px-4 py-3 text-sm text-blaze-light" role="alert">{error}</p>}
      <p className="text-sm text-steel">Drafts are only visible here. Published riffs appear in his riff list under “From Dad”, and can be used for Dad’s challenges. The format is documented in LESSON_SCHEMA.md.</p>

      <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.07] bg-amp-800/70" data-testid="custom-riff-list">
        {riffs.length === 0 && <li className="p-6 text-steel">No riffs yet. Press “New riff” and tap out your first one on the fretboard.</li>}
        {riffs.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className="display-wide truncate text-xl text-bone">{r.riff.title}</p>
              <p className="text-sm text-steel">
                {r.published ? <span className="font-semibold text-neon">Published</span> : "Draft"} · {r.riff.tempo.default} BPM · about {Math.max(1, Math.round(estimatedSeconds(r.riff) / 30) / 2)} min · updated{" "}
                {new Date(r.updatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </p>
            </div>
            <LinkButton href={riffHref(r.id)}>Test</LinkButton>
            <LinkButton href={`/dad/riffs/edit?id=${encodeURIComponent(r.id)}`} variant="primary">
              Edit
            </LinkButton>
            {confirm === r.id ? (
              <Button
                variant="warn"
                onClick={async () => {
                  if (!(await deleteCustomRiff(r.id))) setError("Couldn’t delete it. Check the connection.");
                  setConfirm(null);
                }}
              >
                Really delete
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setConfirm(r.id)}>
                Delete
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
