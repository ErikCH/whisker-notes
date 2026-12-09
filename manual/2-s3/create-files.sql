-- One row per uploaded photo. The S3 object key is <owner_id>/<id>, so the
-- server route only presigns a URL after this insert passes the RLS check.
create table public.files (
  id            uuid primary key default gen_random_uuid(),
  owner_id      text not null default auth.uid() references auth."user" (id) on delete cascade,
  content_type  text not null check (content_type like 'image/%'),
  created_at    timestamptz not null default now()
);
create index files_owner_id_idx on public.files (owner_id);
alter table public.files enable row level security;

create policy "files_select_own" on public.files for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "files_insert_own" on public.files for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "files_delete_own" on public.files for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert, delete on public.files to authenticated;

-- Each note can point at one photo, with its alt text.
alter table public.notes
  add column photo_file_id uuid references public.files (id) on delete set null,
  add column photo_alt text check (char_length(photo_alt) <= 300);
