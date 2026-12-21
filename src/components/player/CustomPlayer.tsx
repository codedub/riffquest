"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { findCustomRiff, refreshCustomRiffs, useCustomRiffs } from "@/lib/store/customRiffs";
import { Player } from "./Player";

/** Plays one of Dad's riffs (stored on the server, cached on the device). */
export function CustomPlayer() {
  useCustomRiffs();
  const [id, setId] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    setId(new URLSearchParams(window.location.search).get("id"));
    refreshCustomRiffs().finally(() => setTried(true));
  }, []);
  const found = id ? findCustomRiff(id) : undefined;
  if (found) return <Player key={found.id + found.updatedAt} riff={found.riff} />;
  if (!tried) return null;
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="display text-5xl text-bone">Riff not found</h1>
      <p className="text-steel">It may have been deleted, or this device hasn’t been online since it was made.</p>
      <Link href="/" className="rounded-xl bg-volt px-5 py-3 font-semibold text-white">
        Back home
      </Link>
    </main>
  );
}
