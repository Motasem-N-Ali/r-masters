// Picks the data backend: Supabase when configured, otherwise this browser's local storage.

import { HAS_SUPABASE, TABLES, SNAPSHOT_VERSION } from '../config.js';

let backendPromise;

export function getBackend() {
  backendPromise ??= HAS_SUPABASE
    ? import('./supabase.js').then((m) => m.createSupabaseBackend())
    : import('./local.js').then((m) => m.createLocalBackend());
  return backendPromise;
}

/** Reads every table into a snapshot object (also the backup file format). */
export async function fetchSnapshot(backend) {
  const lists = await Promise.all(TABLES.map((t) => backend.list(t)));
  return {
    version: SNAPSHOT_VERSION,
    exported_at: new Date().toISOString(),
    source: backend.mode,
    tables: Object.fromEntries(TABLES.map((t, i) => [t, lists[i]])),
  };
}
