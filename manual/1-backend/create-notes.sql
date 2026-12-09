-- Notes, one row per note. owner_id defaults to the signed-in user, and the
-- policies below only let that user read, add and delete their own rows.
create table public.notes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    text not null default auth.uid() references auth."user" (id) on delete cascade,
  cat_name    text not null check (char_length(cat_name) between 1 and 40),
  title       text not null check (char_length(title) between 1 and 80),
  body        text not null default '' check (char_length(body) <= 2000),
  created_at  timestamptz not null default now()
);
create index notes_owner_id_idx on public.notes (owner_id);
alter table public.notes enable row level security;

create policy "notes_select_own" on public.notes for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "notes_insert_own" on public.notes for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "notes_delete_own" on public.notes for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert, delete on public.notes to authenticated;
