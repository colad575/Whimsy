# Connecting the sunset window (one-time setup, ~5 minutes)

The library window stores visitors' sunset photos in a free Supabase project.

## 1. Create the project
1. Go to https://supabase.com and sign up (free plan is fine).
2. Click **New project**, give it a name (e.g. `whimsy`), set a database password (save it somewhere), pick a region near you, and create it. Wait a minute while it sets up.

## 2. Create the table, photo storage and rules
1. In the left sidebar open **SQL Editor** → **New query**.
2. Paste everything below and click **Run**:

```sql
-- One row per sunset: when, where, and which photo file
create table public.sunsets (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  place      text not null check (char_length(place) between 1 and 80),
  path       text not null unique check (path ~ '^\d{4}-\d{2}-\d{2}/[0-9a-f-]{36}\.jpg$')
);
alter table public.sunsets enable row level security;

-- Visitors may view sunsets and add new ones, but never edit or delete them
create policy "Anyone can view sunsets" on public.sunsets
  for select to anon, authenticated using (true);
create policy "Anyone can add a sunset" on public.sunsets
  for insert to anon, authenticated with check (created_at > now() - interval '1 minute');

-- Public photo storage: JPEGs only, 5 MB max each
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sunsets', 'sunsets', true, 5242880, array['image/jpeg']);

create policy "Anyone can upload a sunset photo" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'sunsets');
```

## 3. Copy the two keys into the website
1. In the sidebar open **Project Settings** → **API** (or **Data API**).
2. Copy the **Project URL** and the **anon public** key.
3. Paste them into `supabase-config.js`:

```js
export const SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOi...";
```

These two values are safe to publish: the rules above only let visitors view and add sunsets.
(Never paste the **service_role** key anywhere in the website.)

4. Commit and push. Done!

## Removing a photo
If someone uploads something that shouldn't be there:
1. **Table Editor** → `sunsets` → find the row (check its `place` and `path`) → delete it.
2. **Storage** → `sunsets` → open the date folder → delete the file with the same name.

## Notes
- The window shows the sunsets uploaded since midnight in the visitor's own time zone; the archive shows them all.
- Photos are shrunk to at most 1920 px and re-saved before upload, which also removes hidden photo data like GPS location.
- Free Supabase projects pause after a week without any visits; open the Supabase dashboard to wake it up.
