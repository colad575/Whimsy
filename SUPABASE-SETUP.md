# Connecting the sunset window, studio doodles, bedroom closet and memory wall (one-time setup, ~5 minutes)

The library window (visitors' sunset photos), the studio board (visitors' doodles) the bedroom closet (visitors' outfits) and the bedroom memory wall (visitors' postcards, tickets and keepsakes) are stored in a free Supabase project.

## 1. Create the project
1. Go to https://supabase.com and sign up (free plan is fine).
2. Click **New project**, give it a name (e.g. `whimsy`), set a database password (save it somewhere), pick a region near you, and create it. Wait a minute while it sets up.

## 2. Create the tables, file storage and rules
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

3. Click **New query** again, paste this second block (for the studio doodles) and click **Run**:

```sql
-- One row per doodle pinned in the studio: when, its optional name, and the drawing file
create table public.doodles (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  title      text check (title is null or char_length(title) between 1 and 40),
  path       text not null unique check (path ~ '^\d{4}-\d{2}-\d{2}/[0-9a-f-]{36}\.png$')
);
alter table public.doodles enable row level security;

create policy "Anyone can view doodles" on public.doodles
  for select to anon, authenticated using (true);
create policy "Anyone can add a doodle" on public.doodles
  for insert to anon, authenticated with check (created_at > now() - interval '1 minute');

-- Public drawing storage: PNGs only, 1 MB max each
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('doodles', 'doodles', true, 1048576, array['image/png']);

create policy "Anyone can upload a doodle" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'doodles');
```

4. Click **New query** once more, paste this third block (for the bedroom closet) and click **Run**:

```sql
-- One row per outfit hung in the closet: when, an optional note, and the photo file
create table public.outfits (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  note       text check (note is null or char_length(note) between 1 and 100),
  path       text not null unique check (path ~ '^\d{4}-\d{2}-\d{2}/[0-9a-f-]{36}\.jpg$')
);
alter table public.outfits enable row level security;

create policy "Anyone can view outfits" on public.outfits
  for select to anon, authenticated using (true);
create policy "Anyone can add an outfit" on public.outfits
  for insert to anon, authenticated with check (created_at > now() - interval '1 minute');

-- Public outfit photo storage: JPEGs only, 5 MB max each
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('outfits', 'outfits', true, 5242880, array['image/jpeg']);

create policy "Anyone can upload an outfit photo" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'outfits');
```

5. Another **New query**: paste this fourth block (for the bedroom memory wall) and click **Run**:

```sql
-- One row per memory pinned on the bedroom wall: when, an optional note, the side shown on the wall and (optionally) its other side
create table public.memories (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  note       text check (note is null or char_length(note) between 1 and 100),
  path       text not null unique check (path ~ '^\d{4}-\d{2}-\d{2}/[0-9a-f-]{36}\.jpg$'),
  back       text check (back is null or back ~ '^\d{4}-\d{2}-\d{2}/[0-9a-f-]{36}\.jpg$')
);
alter table public.memories enable row level security;

create policy "Anyone can view memories" on public.memories
  for select to anon, authenticated using (true);
create policy "Anyone can add a memory" on public.memories
  for insert to anon, authenticated with check (created_at > now() - interval '1 minute');

-- Public memory photo storage: JPEGs only, 5 MB max each
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memories', 'memories', true, 5242880, array['image/jpeg']);

create policy "Anyone can upload a memory photo" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'memories');
```

6. **New (library bookshelf):** paste this fifth block and click **Run**:

```sql
-- One row per book a visitor has read: title, optional author, optional 1–5 stars, optional short review
create table public.books (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  title      text not null check (char_length(title) between 1 and 80),
  author     text check (author is null or char_length(author) between 1 and 60),
  rating     smallint check (rating is null or rating between 1 and 5),
  review     text check (review is null or char_length(review) between 1 and 280),
  check (rating is not null or review is not null)
);
alter table public.books enable row level security;

create policy "Anyone can view books" on public.books
  for select to anon, authenticated using (true);
create policy "Anyone can add a book" on public.books
  for insert to anon, authenticated with check (created_at > now() - interval '1 minute');
```

**Already ran the memory wall block before memories had two sides?** Run this once so the wall can keep
the back of a postcard or ticket too:

```sql
alter table public.memories add column if not exists back text
  check (back is null or back ~ '^\d{4}-\d{2}-\d{2}/[0-9a-f-]{36}\.jpg$');
notify pgrst, 'reload schema';
```

## 3. Copy the two keys into the website
1. In the sidebar open **Project Settings** → **API** (or **Data API**).
2. Copy the **Project URL** and the **anon public** key.
3. Paste them into `supabase-config.js`:

```js
export const SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOi...";
```

These two values are safe to publish: the rules above only let visitors view and add sunsets, doodles, outfits and memories.
(Never paste the **service_role** key anywhere in the website.)

4. Commit and push. Done!

## Removing a photo, doodle, outfit or memory
If someone uploads something that shouldn't be there:
1. **Table Editor** → `sunsets` (or `doodles` / `outfits` / `memories` / `books`) → find the row (check its `place`/`title`/`note` and `path`) → delete it.
2. **Storage** (not needed for books) → `sunsets` (or `doodles` / `outfits` / `memories`) → open the date folder → delete the file with the same name.
   For a memory with two sides, also delete the file named in its `back` column.
   For a sunset, also delete the `.full.jpg` file with the same name (the whole, uncropped photo), if there is one.

## Notes
- The studio board shows the newest doodles, pinned around the edge of the board (spots are listed in `doodle-board.js`).
- The window shows the sunsets uploaded since midnight in the visitor's own time zone; the archive shows them all.
- Each new sunset is stored twice: cut to the window's shape (`name.jpg`, what everyone sees) and whole (`name.full.jpg`, so visitors can re-frame it).
- Moving/zooming a sunset, putting archive sunsets in the window and removing them only change that visitor's own window (saved in their browser).
- Photos are shrunk to at most 1920 px and re-saved before upload, which also removes hidden photo data like GPS location.
- Free Supabase projects pause after a week without any visits; open the Supabase dashboard to wake it up.
