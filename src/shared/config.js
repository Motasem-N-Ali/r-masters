// Build-time configuration. Supabase values come from .env (local) or GitHub secrets (deploy).
// When either is missing the app runs in "local mode": data lives in this browser only.

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
export const HAS_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Base path the site is served under, always ending with "/". */
export const BASE = import.meta.env.BASE_URL;

export const TILES_URL = new URL(`${BASE}tiles/west-bank.pmtiles`, location.origin).href;
export const MAP_URL = `${BASE}`;
export const ADMIN_URL = `${BASE}admin/`;

export { WEST_BANK_BOUNDS, MAX_BOUNDS, DEFAULT_CARD_ZOOM, TABLES, SNAPSHOT_VERSION } from './constants.js';
