"use client";

import { useEffect } from "react";
import { startSyncTriggers } from "@/lib/offline/sync";

/**
 * Mounts the offline sync triggers for the whole app (T7.3). Harmless on
 * teacher pages and when no student session exists: the queue is only read.
 */
export default function OfflineSync() {
  useEffect(() => startSyncTriggers(), []);
  return null;
}
