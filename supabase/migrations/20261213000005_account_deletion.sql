-- =============================================================================
-- Crew Daily Reports — 5: deleting your own account, live suggestions
--
-- Apple and Google require that people can delete their account from inside
-- the app. Reports, photos and notes are company work records, so they stay;
-- the person's name and email are removed from them ("Former team member"),
-- and their sign-in is deleted so the email can never sign in again unless
-- they're invited again.
-- =============================================================================

-- A profile must outlive its sign-in (it is the author of reports that stay),
-- so it no longer follows auth.users on delete. New profiles are still only
-- created by the sign-up trigger, from an invitation, with the sign-in's id.
alter table public.profiles drop constraint if exists profiles_id_fkey;

create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles%rowtype;
begin
  if me is null then
    raise exception 'Not signed in.' using errcode = '42501';
  end if;
  perform 1 from public.profiles where role = 'owner' for update;
  select * into p from public.profiles where id = me for update;
  if found then
    if p.role = 'owner' and p.active and (
      select count(*) from public.profiles where role = 'owner' and active
    ) <= 1 then
      raise exception 'You are the only account owner. Make someone else an account owner first.' using errcode = '23514';
    end if;
    update public.profiles
       set full_name = 'Former team member',
           email = '',
           avatar_path = null,
           role = 'user',
           active = false,
           deactivated_at = now()
     where id = me;
  end if;
  delete from auth.users where id = me;
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- The owners' Requests inbox updates live.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'suggestions') then
    alter publication supabase_realtime add table public.suggestions;
  end if;
end $$;
