# Checkpoint Thesis Map

An interactive Arabic (RTL) map that presents a master's thesis on Israeli checkpoints in the West Bank. It is built for the thesis defense, not for publication.

- **`/`**: opens straight onto the map. Checkpoints are drawn with the legend's symbols. Zooming in shows mini-cards. Clicking a checkpoint opens the right-hand panel with three tabs: نظرة عامة / مقابلات / وسائل التواصل. Choosing an interview draws the narrator's journey on the map.
- **`/admin/`**: where the thesis author enters everything: checkpoints, interviews and their drawn routes, social posts, the legend, fields, subjects, context layers and the "about" text.

Vocabulary is in [GLOSSARY.md](GLOSSARY.md). Design decisions are in [docs/adr/](docs/adr/).

## Run locally

```sh
npm install
npm run dev        # http://localhost:5173/r-masters/  and  /r-masters/admin/
npm test           # unit tests (geometry, import, data model)
```

If `.env` has no Supabase values, the app runs in **local mode**:
- Data is saved only in this browser, preloaded with clearly-labelled demo data.
- `/admin` needs no login.

Local mode is handy for trying things out. Nothing is shared between browsers.

## Connect Supabase (one time)

The easiest way is the setup wizard. Run it in a terminal from the repo (Git Bash on Windows):

```sh
bash scripts/setup-supabase.sh
```

It opens each Supabase page in turn, copies the SQL for you, and saves the keys into `.env` and the workflow files. The same steps by hand:

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor** → paste and run [`supabase/schema.sql`](supabase/schema.sql). Optionally also run [`supabase/seed.sql`](supabase/seed.sql), a starter legend based on the interview book.
3. **Authentication → Users → Add user**: create the thesis author's account (email + password, auto-confirm).
4. Make that account an admin. In the SQL Editor:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'AUTHOR_EMAIL';
   ```
5. **Authentication → Sign In / Providers**: turn off "Allow new users to sign up". Strangers couldn't edit anyway, since only `admins` can write, but this keeps the user list clean.
6. **Project Settings → API Keys**: copy the Project URL and the public key (`sb_publishable_…`, or `anon public` on older projects). Put them in `.env` for local development (see `.env.example`):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   ```
   Put the same two values into the `env:` blocks of `.github/workflows/deploy.yml` and `keepalive.yml`. The public key is meant to be public: every visitor's browser receives it. The rules in `schema.sql` keep the data read-only for everyone except admins.

The current project is `odlgvzazimxfxhqxxvec` (Frankfurt).

## Deploy to GitHub Pages

1. Repo **Settings → Pages → Source: GitHub Actions**.
2. Push to `main`. [`deploy.yml`](.github/workflows/deploy.yml) runs the tests, builds, and publishes to `https://<user>.github.io/r-masters/`. The admin is at `…/r-masters/admin/`.

Free GitHub Pages needs a public repository. That's fine here: the content lives in Supabase, not in the repo.

[`keepalive.yml`](.github/workflows/keepalive.yml) reads one row every three days, because Supabase pauses free projects after about a week idle. GitHub turns off scheduled workflows in repos with no commits for 60 days. If that happens, re-enable it from the Actions tab before the defense.

## Defense day: working without internet

The map caches itself, the West Bank base map (`public/tiles/west-bank.pmtiles`, about 42 MB) and the latest data in the browser.
1. The day before, open the deployed map once on the presenting laptop while online.
2. Open **عن الرسالة** and wait until it says the map is ready to work offline.
3. From then on it runs on that laptop even without Wi-Fi.

As a last resort:
- **/admin → النسخ الاحتياطي** downloads a snapshot file. Dragging that file onto the map displays it.
- A snapshot committed as `public/data/snapshot.json` is used if both the network and the cache fail.

## Base map

[Protomaps](https://protomaps.com) vector tiles from OpenStreetMap data, cut to the West Bank, zoom ≤ 14, bundled in the repo. To refresh them, use [`scripts/fetch-tiles.sh`](scripts/fetch-tiles.sh), which needs the [`pmtiles` CLI](https://github.com/protomaps/go-pmtiles/releases).

Labels use the Arabic OSM name where there is one, and the local name otherwise. Some settlement names therefore appear in Hebrew.

## Open question

The thesis lens is not decided yet: time lost, harm, or both (see [ADR 0002](docs/adr/0002-admin-defined-legend-and-fields.md)). Checkpoint fields, legend categories and interview subjects are all editable in `/admin`. When the data arrives, decide:
- which fields appear on the mini-cards;
- whether checkpoint colors should encode a measured value, such as a waiting-time scale;
- whether the overview tab needs charts.
