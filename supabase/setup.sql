-- One-time setup for the world admin. Paste into Supabase → SQL Editor → Run.
-- Anyone can READ the layout and files (the public site needs to). Only signed-in users can WRITE,
-- and you turn off public sign-ups, so the only signed-in user is you.

-- 1. The layout (one row holds the whole world: buildings, positions, colours, stops, project popups)
create table if not exists public.world_layout (
  id int primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.world_layout enable row level security;

drop policy if exists "anyone can read the layout" on public.world_layout;
create policy "anyone can read the layout" on public.world_layout
  for select using (true);

drop policy if exists "admin can write the layout" on public.world_layout;
create policy "admin can write the layout" on public.world_layout
  for all to authenticated using (true) with check (true);

-- 2. File storage for GLBs, floor plans, images and PDFs (public read)
insert into storage.buckets (id, name, public, file_size_limit)
values ('world', 'world', true, 52428800) -- 50 MB per file (the free plan's limit)
on conflict (id) do update set public = true;

drop policy if exists "anyone can read world files" on storage.objects;
create policy "anyone can read world files" on storage.objects
  for select using (bucket_id = 'world');

drop policy if exists "admin can upload world files" on storage.objects;
create policy "admin can upload world files" on storage.objects
  for insert to authenticated with check (bucket_id = 'world');

drop policy if exists "admin can change world files" on storage.objects;
create policy "admin can change world files" on storage.objects
  for update to authenticated using (bucket_id = 'world');

drop policy if exists "admin can delete world files" on storage.objects;
create policy "admin can delete world files" on storage.objects
  for delete to authenticated using (bucket_id = 'world');
