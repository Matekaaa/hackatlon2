-- AfterBuy accounts: every user's receipts, product photos and settings,
-- with row-level security so a user can only ever reach their own rows.
-- Run once in the Supabase SQL editor (safe to run again).

-- ---------- Tables ----------
create table if not exists public.receipts (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,                 -- receiptId(): "store|date|total"
  saved_at timestamptz not null default now(),
  store text not null,
  date text not null,               -- as printed/parsed (usually YYYY-MM-DD)
  total numeric not null,
  currency text not null,
  data jsonb not null,              -- the whole parsed receipt with the user's edits
  file_path text,                   -- Storage object of the original photo/PDF
  file_type text,
  primary key (user_id, id)
);
create index if not exists receipts_user_date on public.receipts (user_id, date desc);

create table if not exists public.item_photos (
  user_id uuid not null,
  receipt_id text not null,
  line_key text not null,
  path text not null,
  type text not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, receipt_id, line_key),
  foreign key (user_id, receipt_id) references public.receipts (user_id, id) on delete cascade
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- Row-level security ----------
alter table public.receipts enable row level security;
alter table public.item_photos enable row level security;
alter table public.user_settings enable row level security;

do $$
declare t text;
begin
  foreach t in array array['receipts', 'item_photos', 'user_settings'] loop
    execute format('drop policy if exists "own rows: select" on public.%I', t);
    execute format('drop policy if exists "own rows: insert" on public.%I', t);
    execute format('drop policy if exists "own rows: update" on public.%I', t);
    execute format('drop policy if exists "own rows: delete" on public.%I', t);
    execute format('create policy "own rows: select" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: update" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- No access at all for signed-out visitors (anon).
revoke all on public.receipts, public.item_photos, public.user_settings from anon;
grant select, insert, update, delete on public.receipts, public.item_photos, public.user_settings to authenticated;

-- ---------- Storage: one private bucket ----------
-- Objects live under <user_id>/...; a user can only reach their own folder.
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do update set public = false;

drop policy if exists "receipts bucket: own folder select" on storage.objects;
drop policy if exists "receipts bucket: own folder insert" on storage.objects;
drop policy if exists "receipts bucket: own folder update" on storage.objects;
drop policy if exists "receipts bucket: own folder delete" on storage.objects;

create policy "receipts bucket: own folder select" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "receipts bucket: own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "receipts bucket: own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "receipts bucket: own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
