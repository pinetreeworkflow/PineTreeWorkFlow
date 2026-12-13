-- PineTree Workflow: database schema and security rules.
-- Run this once in the Supabase SQL Editor (or with the Supabase CLI).
-- Every record in the app is a "doc" in a named collection. Row-level security
-- below decides, on the server, who can read and change each collection.

create table if not exists public.docs (
  collection text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  created_by uuid  default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);
create index if not exists docs_collection_created on public.docs (collection, created_at);
create index if not exists docs_data_project on public.docs ((data->>'projectId')) where data ? 'projectId';

-- ---------- role helpers (SECURITY DEFINER so policies can look up the caller's role) ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select data->>'role' from public.docs
  where collection = 'members' and id = auth.uid()::text
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$ select public.my_role() is not null $$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.my_role() in ('admin','owner'), false) $$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$ select coalesce(public.my_role() = 'owner', false) $$;

-- True when the row was created by the caller (rows store the creator's id in data->>'uid').
create or replace function public.is_mine(d jsonb) returns boolean
language sql stable as $$ select (d->>'uid') = auth.uid()::text $$;

alter table public.docs enable row level security;

-- ---------- READ ----------
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  case collection
    when 'members'     then public.is_member()
    when 'invites'     then public.is_admin()
    when 'adminNotes'  then public.is_admin() or (public.is_member() and data->>'shared' = 'true')
    when 'suggestions' then public.is_owner() or created_by = auth.uid()
    when 'reports'     then public.is_member()
    when 'projects'    then public.is_member()
    when 'photos'      then public.is_member()
    when 'nearMisses'  then public.is_member()
    else false
  end
);

-- ---------- INSERT ----------
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  case collection
    when 'members'     then public.is_owner() or (public.is_admin() and data->>'role' = 'user')
    when 'invites'     then public.is_owner() or (public.is_admin() and data->>'role' = 'user')
    when 'projects'    then public.is_admin()
    when 'reports'     then public.is_member() and public.is_mine(data)
    when 'photos'      then public.is_member() and public.is_mine(data)
    when 'nearMisses'  then public.is_member() and public.is_mine(data)
    when 'suggestions' then public.is_member()
    when 'adminNotes'  then public.is_mine(data) and (public.is_admin() or (public.is_member() and data->>'shared' = 'true'))
    else false
  end
);

-- ---------- UPDATE ----------
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
using (
  case collection
    when 'members'     then public.is_owner() or id = auth.uid()::text or (public.is_admin() and data->>'role' = 'user')
    when 'invites'     then public.is_owner() or (public.is_admin() and data->>'role' = 'user')
    when 'projects'    then public.is_admin()
    when 'reports'     then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'photos'      then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'nearMisses'  then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'suggestions' then public.is_owner()
    when 'adminNotes'  then public.is_owner() or (public.is_member() and public.is_mine(data))
    else false
  end
)
with check (
  case collection
    when 'members'     then public.is_owner() or id = auth.uid()::text or (public.is_admin() and data->>'role' = 'user')
    when 'invites'     then public.is_owner() or (public.is_admin() and data->>'role' = 'user')
    when 'projects'    then public.is_admin()
    when 'reports'     then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'photos'      then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'nearMisses'  then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'suggestions' then public.is_owner()
    when 'adminNotes'  then public.is_owner() or (public.is_member() and public.is_mine(data))
    else false
  end
);

-- ---------- DELETE ----------
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (
  case collection
    when 'members'     then public.is_owner() or (public.is_admin() and data->>'role' = 'user')
    when 'invites'     then public.is_owner() or (public.is_admin() and data->>'role' = 'user')
    when 'projects'    then public.is_owner()
    when 'reports'     then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'photos'      then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'nearMisses'  then public.is_admin() or (public.is_member() and public.is_mine(data))
    when 'suggestions' then public.is_owner()
    when 'adminNotes'  then public.is_owner() or (public.is_member() and public.is_mine(data)) or (data->>'shared' = 'true' and public.is_admin())
    else false
  end
);

-- ---------- Guard rules that policies can't express (old vs new values) ----------
create or replace function public.docs_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    -- ids, collection and owner of a row never change
    if new.collection <> old.collection or new.id <> old.id then raise exception 'collection and id are fixed'; end if;
    new.created_by := old.created_by;
    new.updated_at := now();
    if old.collection = 'members' and not public.is_owner() then
      -- only owners change roles; people editing their own row may only touch photo/active fields
      if (new.data->>'role') is distinct from (old.data->>'role') and not (public.is_admin() and old.data->>'role' = 'user' and new.data->>'role' = 'user') then
        raise exception 'only an account owner can change roles';
      end if;
      if old.id = auth.uid()::text and not public.is_admin() then
        if (new.data - 'photoUrl' - 'origUrl' - 'crop' - 'active' - 'activeAt') is distinct from (old.data - 'photoUrl' - 'origUrl' - 'crop' - 'active' - 'activeAt') then
          raise exception 'your name and email are set by an admin';
        end if;
      end if;
    end if;
    -- creators of reports/photos/near misses cannot reassign them to someone else
    if old.collection in ('reports','photos','nearMisses','adminNotes') and (new.data->>'uid') is distinct from (old.data->>'uid') then
      raise exception 'the author of a record cannot change';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists docs_guard_trg on public.docs;
create trigger docs_guard_trg before update on public.docs for each row execute function public.docs_guard();

-- Never let a member delete or demote the last account owner.
create or replace function public.protect_last_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.collection = 'members' and old.data->>'role' = 'owner'
     and (tg_op = 'DELETE' or new.data->>'role' <> 'owner')
     and (select count(*) from public.docs where collection = 'members' and data->>'role' = 'owner') <= 1 then
    raise exception 'there must always be at least one account owner';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists docs_last_owner_trg on public.docs;
create trigger docs_last_owner_trg before update or delete on public.docs for each row execute function public.protect_last_owner();

-- ---------- Claiming a personal invite ----------
-- The invite code is the secret. A signed-in person who knows it becomes a member with the
-- role and name the admin chose. The invite is then used up. Members can't read invites directly.
create or replace function public.claim_invite(code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare inv public.docs; old public.docs; uid text := auth.uid()::text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.docs where collection = 'members' and id = uid) then
    return jsonb_build_object('ok', true, 'already', true);
  end if;
  select * into inv from public.docs where collection = 'invites' and id = code for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'That invite link isn''t valid or was already used.'); end if;
  if inv.data->>'replaces' is not null and inv.data->>'replaces' <> '' then
    select * into old from public.docs where collection = 'members' and id = inv.data->>'replaces';
  end if;
  insert into public.docs (collection, id, data, created_by) values ('members', uid,
    jsonb_build_object('role', inv.data->>'role', 'label', inv.data->>'name', 'email', coalesce(inv.data->>'email',''),
      'addedAt', (extract(epoch from now())*1000)::bigint, 'active', true, 'activeAt', (extract(epoch from now())*1000)::bigint,
      'photoUrl', coalesce(old.data->>'photoUrl','')), auth.uid());
  if old.id is not null and old.id <> uid then
    -- the replaced member's account loses access. (Owner protection trigger still applies.)
    delete from public.docs where collection = 'members' and id = old.id;
  end if;
  delete from public.docs where collection = 'invites' and id = code;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.claim_invite(text) from public, anon;
grant execute on function public.claim_invite(text) to authenticated;

-- First-time setup: the very first person to call this becomes the account owner.
-- It refuses once any owner exists.
create or replace function public.claim_first_owner(display_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid text := auth.uid()::text;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.docs where collection = 'members' and data->>'role' = 'owner') then
    return jsonb_build_object('ok', false, 'error', 'An account owner already exists.');
  end if;
  insert into public.docs (collection, id, data, created_by) values ('members', uid,
    jsonb_build_object('role','owner','label',coalesce(nullif(trim(display_name),''),'Owner'),'email',coalesce((auth.jwt()->>'email'),''),
      'addedAt',(extract(epoch from now())*1000)::bigint,'active',true,'activeAt',(extract(epoch from now())*1000)::bigint,'photoUrl',''), auth.uid())
  on conflict (collection, id) do nothing;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.claim_first_owner(text) from public, anon;
grant execute on function public.claim_first_owner(text) to authenticated;

create or replace function public.owner_exists() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.docs where collection = 'members' and data->>'role' = 'owner')
$$;
grant execute on function public.owner_exists() to authenticated;

-- ---------- Realtime ----------
alter table public.docs replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.docs; exception when others then null; end;
end $$;

-- ---------- Photo storage ----------
-- Bucket "photos": signed-in members upload; files have unguessable names.
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
drop policy if exists photos_upload on storage.objects;
create policy photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member());
drop policy if exists photos_delete on storage.objects;
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (owner = auth.uid() or public.is_admin()));
