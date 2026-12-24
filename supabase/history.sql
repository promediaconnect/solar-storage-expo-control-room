-- Full history: every add / change / delete is written here by the database itself.
-- Nobody can edit or remove entries from the app. Safe to run again.
create table if not exists public.history (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  record_id text, kind text not null, action text not null,
  name text, who text, who_id uuid,
  changes jsonb          -- {"field": [old, new]}; null = details were not recorded (before history was switched on)
);
create index if not exists history_at_idx on public.history(at desc);
create index if not exists history_record_idx on public.history(record_id);
alter table public.history enable row level security;
revoke all on public.history from anon, authenticated;
grant select on public.history to authenticated;
drop policy if exists "team reads history" on public.history;
create policy "team reads history" on public.history for select to authenticated
  using ((select public.my_role()) in ('admin','expo','forms'));

-- one row per value inside a record; pictures and long texts are not copied
create or replace function public.history_flat(d jsonb) returns table(k text, v text)
language sql immutable set search_path = public as $$
  with recursive f(k, val) as (
    select e.key, e.value from jsonb_each(case when jsonb_typeof(d)='object' then d else '{}'::jsonb end) e
    union all
    select f.k||'.'||e.key, e.value from f, jsonb_each(case when jsonb_typeof(f.val)='object' then f.val else '{}'::jsonb end) e
  )
  select f.k, nullif(f.val #>> '{}', '') from f
  where jsonb_typeof(f.val) <> 'object' and f.k not in ('id','updatedAt','updatedBy','createdAt','seeded')
$$;

create or replace function public.log_record() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; d jsonb; knd text; ch jsonb; nm text; w text;
begin
  begin
    if tg_op <> 'INSERT' then o := old.data; end if;
    if tg_op <> 'DELETE' then n := new.data; end if;
    d := coalesce(n, o); knd := case when tg_op='DELETE' then old.kind else new.kind end;
    if knd = 'settings' then      -- names only: settings hold bank details
      select jsonb_object_agg(coalesce(a.key,b.key), '[]'::jsonb) into ch
      from jsonb_each(coalesce(o,'{}')) a full join jsonb_each(coalesce(n,'{}')) b on a.key=b.key
      where a.value is distinct from b.value and coalesce(a.key,b.key) not in ('invoiceNext','contractNext','usdRateDate','seeded');
    else
      select jsonb_object_agg(coalesce(a.k,b.k), jsonb_build_array(
        case when a.v like 'data:%' then '[image]' else left(a.v,160) end,
        case when b.v like 'data:%' then '[image]' else left(b.v,160) end)) into ch
      from public.history_flat(o) a full join public.history_flat(n) b on a.k=b.k
      where a.v is distinct from b.v;
    end if;
    if ch is null and tg_op = 'UPDATE' then return null; end if;
    nm := case knd when 'settings' then 'Settings'
      when 'doc' then concat_ws(' ', d->>'type', d->'data'->>'number', '·', coalesce(d->'data'->>'brandName', d->'data'->>'company'))
      else coalesce(nullif(d->>'name',''), nullif(d->>'title',''), nullif(d->>'clientName',''),
        (select r.data->>'name' from public.records r where r.id = d->>'brandId' and r.kind='brand'),
        nullif(d->>'code',''), nullif(d->>'location',''), nullif(d->>'category','')) end;
    select p.name into w from public.profiles p where p.id = auth.uid();
    insert into public.history(record_id, kind, action, name, who, who_id, changes)
    values (case when tg_op='DELETE' then old.id else new.id end, knd,
      case tg_op when 'INSERT' then 'added' when 'UPDATE' then 'changed' else 'deleted' end,
      left(nm,160), coalesce(w,'System'), auth.uid(), coalesce(ch,'{}'::jsonb));
  exception when others then null;   -- history must never stop a save
  end;
  return null;
end $$;
drop trigger if exists records_history on public.records;
create trigger records_history after insert or update or delete on public.records
  for each row execute function public.log_record();

create or replace function public.log_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if tg_op='UPDATE' and old.role is not distinct from new.role and old.name is not distinct from new.name then return null; end if;
    insert into public.history(record_id, kind, action, name, who, who_id, changes)
    values (new.id::text, 'team', case tg_op when 'INSERT' then 'added' else 'changed' end, coalesce(new.name,new.email),
      coalesce((select p.name from public.profiles p where p.id=auth.uid()),'System'), auth.uid(),
      case when tg_op='UPDATE' and old.role is distinct from new.role then jsonb_build_object('role', jsonb_build_array(old.role,new.role))
           when tg_op='UPDATE' then jsonb_build_object('name', jsonb_build_array(old.name,new.name)) else jsonb_build_object('role', jsonb_build_array(null,new.role)) end);
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists profiles_history on public.profiles;
create trigger profiles_history after insert or update on public.profiles
  for each row execute function public.log_profile();
revoke execute on function public.log_record(), public.log_profile(), public.history_flat(jsonb) from public, anon, authenticated;

-- first run only: what is still known about the past (when each item was added and last changed)
insert into public.history(at, record_id, kind, action, name, who, who_id, changes)
select x.at, r.id, r.kind, x.action,
  left(case r.kind when 'doc' then concat_ws(' ', r.data->>'type', r.data->'data'->>'number', '·', coalesce(r.data->'data'->>'brandName', r.data->'data'->>'company'))
    else coalesce(nullif(r.data->>'name',''), nullif(r.data->>'title',''), nullif(r.data->>'clientName',''), b.data->>'name', nullif(r.data->>'code',''), nullif(r.data->>'location','')) end,160),
  case when x.action='changed' then coalesce(p.name, nullif(r.data->>'updatedBy','')) end, case when x.action='changed' then r.updated_by end, null
from public.records r
left join public.records b on b.id = r.data->>'brandId' and b.kind='brand'
left join public.profiles p on p.id = r.updated_by
cross join lateral (values ('added', (r.data->>'createdAt')::timestamptz), ('changed', case when r.data->>'createdAt' is null or r.updated_at > (r.data->>'createdAt')::timestamptz + interval '1 minute' then r.updated_at end)) x(action, at)
where x.at is not null and r.kind not in ('settings','logo') and not exists (select 1 from public.history);
