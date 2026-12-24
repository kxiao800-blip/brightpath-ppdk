"use client";

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";
import { syncCounts, type SyncCounts, type SyncState } from "@/lib/offline/queue";
import { syncNow } from "@/lib/offline/sync";
import { Icon, type IconName } from "./icons";

/** Follows a query on the tablet's own store, also across browser tabs. */
export function useLive<T>(query: () => Promise<T>, key: string): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    const subscription = liveQuery(query).subscribe({
      next: setValue,
      error: () => setValue(null),
    });
    return () => subscription.unsubscribe();
    // The query is rebuilt on every render; `key` says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return value;
}

const LOOK: Record<SyncState, { icon: IconName; className: string }> = {
  Synced: { icon: "cloudCheck", className: "bg-leaf-wash text-leaf-deep" },
  "Pending Sync": { icon: "cloudWait", className: "bg-sun-wash text-ink" },
  "Sync Failed": { icon: "cloudAlert", className: "bg-clay-wash text-clay" },
};

export function overallState({ pending, failed }: SyncCounts): SyncState {
  if (failed > 0) return "Sync Failed";
  return pending > 0 ? "Pending Sync" : "Synced";
}

/**
 * Where the finished work is: "Synced", "Pending Sync" or "Sync Failed".
 * Tapping it while something is waiting sends everything again straight away.
 */
export default function SyncStatus() {
  const counts = useLive(syncCounts, "counts");
  const [busy, setBusy] = useState(false);
  if (!counts) return null;

  const state = overallState(counts);
  const { icon, className } = LOOK[state];
  const waiting = counts.pending + counts.failed;

  async function retry() {
    setBusy(true);
    try {
      await syncNow();
    } catch {
      // Still offline: the count simply stays.
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void retry()}
      disabled={busy || waiting === 0}
      aria-live="polite"
      aria-label={
        waiting === 0 ? "Synced: all work is saved at school" : `${state}: ${waiting}. Tap to send now`
      }
      className={`bp-status flex min-h-14 items-center gap-2 rounded-full px-4 text-base font-semibold ${className}`}
    >
      <Icon name={icon} className="h-7 w-7" />
      <span className="hidden sm:inline">
        {busy ? "Sending…" : waiting === 0 ? state : `${state} · ${waiting}`}
      </span>
    </button>
  );
}
