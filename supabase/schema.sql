-- Checkpoint thesis map — database schema.
-- Paste into Supabase → SQL Editor → Run. Safe to run once on a new project.
--
-- Access rules (Row Level Security):
--   • everyone (the public map) may READ every table;
--   • only users listed in public.admins may WRITE. Creating an account is not enough.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------------------------
-- Admins

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security; -- no policies: not readable through the API

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------------------------
-- Tables

create table public.site_settings (
  id int primary key default 1 check (id = 1),
  about_title text not null default '',
  about_body text not null default '',
  card_zoom numeric not null default 12.5,
  updated_at timestamptz not null default now()
);

create table public.legend_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('checkpoint', 'travel_mode', 'context_area', 'context_line', 'context_point')),
  name text not null,
  description text not null default '',
  symbol text not null default 'circle',
  symbol_url text,
  color text not null default '#8c1c13',
  size numeric not null default 1,
  line_style text not null default 'solid',
  line_width numeric not null default 3,
  fill_opacity numeric not null default 0.55,
  visible_default boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.field_definitions (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  type text not null default 'text' check (type in ('number', 'text', 'select')),
  unit text not null default '',
  options text not null default '',
  show_on_card boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.subject_tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#b45309',
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.checkpoints (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid references public.legend_items (id) on delete set null,
  lat double precision not null,
  lng double precision not null,
  description text not null default '',
  fields jsonb not null default '{}'::jsonb,       -- { "<field_definitions.id>": value }
  thumbnail_url text,
  created_at timestamptz not null default now()
);

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  number text not null default '',
  title text not null default '',
  tag_ids uuid[] not null default '{}',
  narrator text not null default '',
  researcher text not null default '',
  interview_date date,
  body text not null default '',
  youtube_links jsonb not null default '[]'::jsonb,  -- [{ "title", "url" }]
  routes jsonb not null default '[]'::jsonb,         -- [{ id, from, to, date, features: [GeoJSON LineString Feature with properties.mode_id] }]
  checkpoint_ids uuid[] not null default '{}',       -- in travel order
  media jsonb not null default '[]'::jsonb,          -- reserved for photos / audio later
  created_at timestamptz not null default now()
);

create table public.social_posts (
  id uuid primary key default gen_random_uuid(),
  checkpoint_id uuid not null references public.checkpoints (id) on delete cascade,
  platform text not null default 'other',
  handle text not null default '',
  posted_at date,
  body text not null default '',
  url text not null default '',
  created_at timestamptz not null default now()
);

create table public.context_features (
  id uuid primary key default gen_random_uuid(),
  legend_item_id uuid not null references public.legend_items (id) on delete cascade,
  name text not null default '',
  geometry jsonb not null,                           -- GeoJSON geometry
  created_at timestamptz not null default now()
);

insert into public.site_settings (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------------------------------
-- Row Level Security: public read, admin write

do $$
declare
  t text;
begin
  foreach t in array array['site_settings', 'legend_items', 'field_definitions', 'subject_tags',
                           'checkpoints', 'interviews', 'social_posts', 'context_features']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "public read" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check (public.is_admin())', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using (public.is_admin())', t);
    execute format('grant select on public.%I to anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Storage: bucket "media" (thumbnails, uploaded symbols; later photos and audio).
-- Public bucket = files readable by URL; only admins may upload, replace or delete.

insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict (id) do nothing;

create policy "media admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
create policy "media admin update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin());
create policy "media admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());
