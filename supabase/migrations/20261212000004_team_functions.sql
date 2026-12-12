-- =============================================================================
-- Crew Daily Reports — 4/4: team management
--
-- Names, roles and active status can't be written directly (see the column
-- privileges in migration 2). These functions are the only way to change them,
-- and each one checks the caller's role first. The app calls them with
-- supabase.rpc('set_member_role', { target, new_role }) and so on.
-- =============================================================================

-- Rename someone. Owners: anyone. Admins: Users only.
create or replace function public.update_member_name(target uuid, new_name text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  t public.profiles%rowtype;
begin
  if not private.is_admin() then
    raise exception 'Only account owners and admins can rename people.' using errcode = '42501';
  end if;
  select * into t from public.profiles where id = target;
  if not found then
    raise exception 'That person was not found.' using errcode = 'P0002';
  end if;
  if not private.is_owner() and t.role <> 'user' then
    raise exception 'Admins can only rename Users.' using errcode = '42501';
  end if;
  if new_name is null or length(btrim(new_name)) = 0 then
    raise exception 'Enter a name.' using errcode = '22023';
  end if;
  update public.profiles set full_name = btrim(new_name) where id = target;
end $$;

-- Change someone's role. Owners only. The last active owner can't be demoted.
create or replace function public.set_member_role(target uuid, new_role public.app_role)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  t public.profiles%rowtype;
begin
  if not private.is_owner() then
    raise exception 'Only account owners can change roles.' using errcode = '42501';
  end if;
  -- Lock every owner row so two owners can't demote each other at the same time.
  perform 1 from public.profiles where role = 'owner' for update;
  select * into t from public.profiles where id = target for update;
  if not found then
    raise exception 'That person was not found.' using errcode = 'P0002';
  end if;
  if t.role = 'owner' and new_role <> 'owner' and t.active and (
    select count(*) from public.profiles where role = 'owner' and active
  ) <= 1 then
    raise exception 'There must always be at least one account owner.' using errcode = '23514';
  end if;
  update public.profiles set role = new_role where id = target;
end $$;

-- Remove someone from the team (or bring them back). Their reports and photos stay.
-- Owners: anyone but themselves. Admins: Users only.
create or replace function public.set_member_active(target uuid, make_active boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  t public.profiles%rowtype;
begin
  if not private.is_admin() then
    raise exception 'Only account owners and admins can remove people.' using errcode = '42501';
  end if;
  if target = auth.uid() then
    raise exception 'You can''t remove yourself.' using errcode = '42501';
  end if;
  perform 1 from public.profiles where role = 'owner' for update;
  select * into t from public.profiles where id = target for update;
  if not found then
    raise exception 'That person was not found.' using errcode = 'P0002';
  end if;
  if not private.is_owner() and t.role <> 'user' then
    raise exception 'Admins can only remove or restore Users.' using errcode = '42501';
  end if;
  if not make_active and t.role = 'owner' and t.active and (
    select count(*) from public.profiles where role = 'owner' and active
  ) <= 1 then
    raise exception 'There must always be at least one account owner.' using errcode = '23514';
  end if;
  update public.profiles
     set active = make_active,
         deactivated_at = case when make_active then null else now() end
   where id = target;
end $$;

revoke all on function public.update_member_name(uuid, text) from public, anon;
revoke all on function public.set_member_role(uuid, public.app_role) from public, anon;
revoke all on function public.set_member_active(uuid, boolean) from public, anon;
grant execute on function public.update_member_name(uuid, text) to authenticated;
grant execute on function public.set_member_role(uuid, public.app_role) to authenticated;
grant execute on function public.set_member_active(uuid, boolean) to authenticated;
