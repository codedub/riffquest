"use client";
import type { SyncStatus } from "@/lib/sync/client";

const LABEL: Record<SyncStatus, { text: string; cls: string }> = {
  starting: { text: "Connecting…", cls: "bg-white/5 text-steel" },
  synced: { text: "Saved to server", cls: "bg-neon/10 text-neon" },
  saving: { text: "Saving…", cls: "bg-volt/10 text-volt-light" },
  offline: { text: "Offline: saved on this device", cls: "bg-blaze/10 text-blaze-light" },
  "local-only": { text: "Saved on this device only", cls: "bg-white/5 text-steel" },
  error: { text: "Server save failed, will retry", cls: "bg-blaze/10 text-blaze-light" },
};

export function SyncBadge({ status, compact = false }: { status: SyncStatus; compact?: boolean }) {
  const l = LABEL[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${l.cls}`} data-testid="sync-status" title={l.text}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z" />
      </svg>
      {compact ? null : l.text}
    </span>
  );
}
