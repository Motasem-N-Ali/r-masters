# Static site on GitHub Pages, data in Supabase, offline cache for the defense

The Author is a non-coder who must be able to edit content from a link, so the data lives in Supabase (Postgres, Auth, Storage) and the site is a static Vite build on GitHub Pages. That makes the map depend on internet access and on a free Supabase project that pauses after about a week idle. The presentation must still work at the defense, so: the service worker caches the app and the whole West Bank base map (a single PMTiles file we host ourselves, not a third-party tile server); the last data loaded is kept in IndexedDB; the Author can download a Snapshot file and drop it onto the map as a last resort; and a scheduled GitHub Action pings Supabase so it stays awake.

## Considered Options

- **Local Node server with JSON files on the Author's laptop**: works offline by nature, but the Author would have to run it, and nobody else could open the site.
- **Browser-only storage with manual export/import**: no backend, but data is easy to lose and images are awkward.

## Consequences

- `/admin` writes require one Supabase Auth account listed in `public.admins`. The public map reads through the anon key, and RLS keeps it read-only.
- Without Supabase settings the app runs in "local mode" (browser storage plus demo data), so it can be tried and developed with no backend.
