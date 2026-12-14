-- =====================================================================
--  Solar & Storage Pakistan — Expo Control Room : database setup
--  Supabase > SQL Editor > New query > paste this whole file > Run
-- =====================================================================

-- 1) Team profiles (one row per login). The FIRST person to sign up becomes admin.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  role text not null default 'pending' check (role in ('admin','expo','forms','design','social','pending')),
  created_at timestamptz not null default now()
);

-- 2) All app data (exhibitors, posts, documents, settings) as JSON records
create table if not exists public.records (
  id text primary key,
  kind text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
create index if not exists records_kind_idx on public.records(kind);

-- 3) Auto-create a profile when someone signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', new.email),
          case when lower(new.email) = 'info.promedia0@gmail.com' then 'admin'   -- owner account
               when (select count(*) from public.profiles where role = 'admin') = 0 then 'admin'
               else 'pending' end);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- helper: current user's role
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;

-- table access for signed-in users (the rules below decide what each role may do)
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.records to authenticated;
revoke all on public.profiles from anon;
revoke all on public.records from anon;

-- 4) Security rules
alter table public.profiles enable row level security;
alter table public.records  enable row level security;

drop policy if exists "read own or admin reads all" on public.profiles;
create policy "read own or admin reads all" on public.profiles for select
  using (id = auth.uid() or public.my_role() = 'admin');
drop policy if exists "admin updates profiles" on public.profiles;
create policy "admin updates profiles" on public.profiles for update
  using (public.my_role() = 'admin');

drop policy if exists "team reads records" on public.records;
create policy "team reads records" on public.records for select
  using (public.my_role() in ('admin','expo','forms','design','social'));
drop policy if exists "team writes records" on public.records;
create policy "team writes records" on public.records for insert
  with check (public.my_role() in ('admin','expo','forms','design','social'));
drop policy if exists "team updates records" on public.records;
create policy "team updates records" on public.records for update
  using (public.my_role() in ('admin','expo','forms','design','social'));
drop policy if exists "team deletes records" on public.records;
create policy "team deletes records" on public.records for delete
  using (public.my_role() in ('admin','expo','forms','social') or (public.my_role() = 'design' and kind = 'brand'));

-- 5) Live updates: everyone sees changes instantly
do $$ begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null; end $$;

-- 6) Private file storage for invoices, contracts, booking forms, letters, payment slips
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 52428800)   -- 50 MB per file
on conflict (id) do nothing;

drop policy if exists "team reads files" on storage.objects;
create policy "team reads files" on storage.objects for select
  using (bucket_id = 'files' and public.my_role() in ('admin','expo','forms','design','social'));
drop policy if exists "team uploads files" on storage.objects;
create policy "team uploads files" on storage.objects for insert
  with check (bucket_id = 'files' and public.my_role() in ('admin','expo','forms','design','social'));
drop policy if exists "team deletes files" on storage.objects;
create policy "team deletes files" on storage.objects for delete
  using (bucket_id = 'files' and public.my_role() in ('admin','expo','forms','social'));
