// Loading data for the public map, with fallbacks so the defense never shows an empty map:
//   1. live data (Supabase or local mode)   → also saved in IndexedDB
//   2. the last copy saved in IndexedDB     (offline / Supabase paused)
//   3. data/snapshot.json shipped with the site, if the developer committed one
//   4. empty

import { get, set } from 'idb-keyval';
import { BASE } from './config.js';
import { fetchSnapshot, getBackend } from './backend/index.js';
import { emptySnapshot, validateSnapshot } from './model.js';

const CACHE_KEY = 'thesis-map:last-snapshot';
const LIVE_TIMEOUT_MS = 12000;

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

/** @returns {Promise<{snapshot, origin: 'live'|'cache'|'bundled'|'empty', mode?: string, error?: Error}>} */
export async function loadForMap() {
  let error;
  try {
    const backend = await getBackend();
    const snapshot = await withTimeout(fetchSnapshot(backend), LIVE_TIMEOUT_MS);
    set(CACHE_KEY, snapshot).catch(() => {});
    return { snapshot, origin: 'live', mode: backend.mode };
  } catch (e) {
    error = e;
  }
  try {
    const cached = await get(CACHE_KEY);
    if (cached) return { snapshot: validateSnapshot(cached), origin: 'cache', error };
  } catch {
    /* ignore */
  }
  try {
    const res = await fetch(`${BASE}data/snapshot.json`, { cache: 'no-cache' });
    if (res.ok) return { snapshot: validateSnapshot(await res.json()), origin: 'bundled', error };
  } catch {
    /* ignore */
  }
  return { snapshot: emptySnapshot(), origin: 'empty', error };
}

/** Reads a backup file chosen by the user. */
export async function readSnapshotFile(file) {
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error('تعذّرت قراءة الملف. يجب أن يكون ملف JSON نزّلته من لوحة الإدارة.');
  }
  return validateSnapshot(parsed);
}

export function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
