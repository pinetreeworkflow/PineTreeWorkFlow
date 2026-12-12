-- =============================================================================
-- Crew Daily Reports — 2/4: triggers, role helpers, row-level security
--
-- Who can do what (enforced here, on the server):
--
--                         Account owner   Admin               User
--   See projects/reports  yes             yes                 yes
--   Create projects       yes             yes                 no
--   Rename projects       yes             yes                 no
--   Delete projects       yes             no                  no
--   Daily reports         any             any                 own (create/edit/delete)
--   Photos                any             any                 own
--   Near misses           any             any                 own; anyone may add notes
--   Shared notes          delete any      delete any          add; delete own
--   Admin-only notes      see/add/delete  see/add/delete own  no access
--   Invite people         any role        Users only          no
--   Change roles          yes             no                  no
--   Rename / deactivate   anyone          Users only          no
--   Suggestions           read & manage   send                send
--
-- A deactivated person (profiles.active = false) can sign in but sees nothing.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Role helpers. SECURITY DEFINER so they can read profiles without recursing
-- through profiles' own RLS. They live in "private", which the API doesn't expose.
-- -----------------------------------------------------------------------------
create or replace function private.my_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid() and p.active
$$;

create or replace function private.is_member()
returns boolean language sql stable security definer set search_path = ''
as $$ select private.my_role() is not null $$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() in ('owner', 'admin'), false) $$;

create or replace function private.is_owner()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() = 'owner', false) $$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.my_role(), private.is_member(), private.is_admin(), private.is_owner() to authenticated;

-- -----------------------------------------------------------------------------
-- Timestamps and immutable columns
-- -----------------------------------------------------------------------------
create or replace function private.stamp_row()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
  else
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  return new;
end $$;

create or replace function private.stamp_created()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.created_at := now();
  return new;
end $$;

-- The author of a row never changes, even when an admin edits it.
create or replace function private.keep_author()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'The author of a record cannot be changed.' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger stamp before insert or update on public.profiles    for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.projects    for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.reports     for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.near_misses for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.photos      for each row execute function private.stamp_row();
create trigger stamp before insert on public.report_notes    for each row execute function private.stamp_created();
create trigger stamp before insert on public.admin_notes     for each row execute function private.stamp_created();
create trigger stamp before insert on public.near_miss_notes for each row execute function private.stamp_created();
create trigger stamp before insert on public.suggestions     for each row execute function private.stamp_created();
create trigger stamp before insert on public.invitations     for each row execute function private.stamp_created();

create trigger keep_author before update on public.reports     for each row execute function private.keep_author();
create trigger keep_author before update on public.near_misses for each row execute function private.keep_author();
create trigger keep_author before update on public.photos      for each row execute function private.keep_author();

-- Reports: record who last edited; only known work types.
create or replace function private.check_report()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_by := auth.uid();
  if exists (
    select 1 from unnest(new.work_types) t
    where not exists (select 1 from public.work_types w where w.name = t)
  ) then
    raise exception 'Unknown work type in %', new.work_types using errcode = '23514';
  end if;
  return new;
end $$;
create trigger check_report before insert or update on public.reports for each row execute function private.check_report();

-- Photos: the file path can't move, and a photo stays inside its report's / near miss's project.
create or replace function private.check_photo()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.storage_path is distinct from old.storage_path then
    raise exception 'A photo''s file path cannot be changed.' using errcode = '42501';
  end if;
  if new.report_id is not null and not exists (
    select 1 from public.reports r where r.id = new.report_id and r.project_id = new.project_id
  ) then
    raise exception 'Photo and report belong to different projects.' using errcode = '23514';
  end if;
  if new.near_miss_id is not null and not exists (
    select 1 from public.near_misses n where n.id = new.near_miss_id and n.project_id = new.project_id
  ) then
    raise exception 'Photo and near miss belong to different projects.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger check_photo before insert or update on public.photos for each row execute function private.check_photo();

-- Suggestions: the server records who changed the status and when.
create or replace function private.track_suggestion()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.previous_status   := old.status;
    new.status_changed_by := auth.uid();
    new.status_changed_at := now();
  end if;
  return new;
end $$;
create trigger track_status before update on public.suggestions for each row execute function private.track_suggestion();

-- Invitations: the server sets the inviter, and the email must be new to the team.
create or replace function private.check_invitation()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.email := lower(btrim(new.email));
  if tg_op = 'INSERT' then
    new.invited_by  := auth.uid();
    new.accepted_at := null;
    new.accepted_by := null;
  end if;
  if exists (select 1 from public.profiles p where p.email = new.email) then
    raise exception '% already has an account.', new.email using errcode = '23505';
  end if;
  return new;
end $$;
create trigger check_invitation before insert or update of email on public.invitations
  for each row execute function private.check_invitation();

-- -----------------------------------------------------------------------------
-- Sign-up gate. Runs when Supabase Auth creates a user. No pending invitation →
-- the sign-up is rejected, so nobody can join who wasn't invited.
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  inv public.invitations%rowtype;
begin
  select * into inv
  from public.invitations i
  where i.email = lower(btrim(new.email)) and i.accepted_at is null
  for update;

  if not found then
    raise exception 'not_invited: % has not been invited to Crew Daily Reports.', new.email
      using errcode = 'P0001';
  end if;

  insert into public.profiles (id, email, full_name, role, invited_by)
  values (new.id, lower(btrim(new.email)), inv.full_name, inv.role, inv.invited_by);

  update public.invitations set accepted_at = now(), accepted_by = new.id where id = inv.id;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep profiles.email in step when someone changes their sign-in email.
create or replace function private.sync_user_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles set email = lower(btrim(new.email)) where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function private.sync_user_email();

-- -----------------------------------------------------------------------------
-- Table privileges. Nothing for anonymous visitors; signed-in users get only
-- what the policies below allow. Some columns are locked down further.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- profiles: rows are created by the sign-up trigger; names/roles change only
-- through the checked functions in migration 4. People may set their own photo.
revoke insert, update, delete on public.profiles from authenticated;
grant update (avatar_path) on public.profiles to authenticated;

-- invitations: only these columns can be edited while pending.
revoke update on public.invitations from authenticated;
grant update (email, full_name, role) on public.invitations to authenticated;

-- suggestions: owners move them between New / Saved / Completed / Trash.
revoke update on public.suggestions from authenticated;
grant update (status, completion_note) on public.suggestions to authenticated;

-- notes are add/delete only.
revoke update on public.report_notes, public.admin_notes, public.near_miss_notes from authenticated;

-- -----------------------------------------------------------------------------
-- Row-level security
-- -----------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.invitations     enable row level security;
alter table public.work_types      enable row level security;
alter table public.projects        enable row level security;
alter table public.reports         enable row level security;
alter table public.report_notes    enable row level security;
alter table public.admin_notes     enable row level security;
alter table public.near_misses     enable row level security;
alter table public.near_miss_notes enable row level security;
alter table public.photos          enable row level security;
alter table public.suggestions     enable row level security;

-- profiles
create policy "members see the team; everyone sees themselves" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_member()));
create policy "members change their own photo" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and (select private.is_member()))
  with check (id = (select auth.uid()));

-- invitations
create policy "admins see invitations" on public.invitations
  for select to authenticated using ((select private.is_admin()));
create policy "owners invite anyone, admins invite users" on public.invitations
  for insert to authenticated
  with check ((select private.is_owner()) or ((select private.is_admin()) and role = 'user'));
create policy "edit pending invitations within your rights" on public.invitations
  for update to authenticated
  using (accepted_at is null and ((select private.is_owner()) or ((select private.is_admin()) and role = 'user')))
  with check ((select private.is_owner()) or ((select private.is_admin()) and role = 'user'));
create policy "revoke pending invitations within your rights" on public.invitations
  for delete to authenticated
  using (accepted_at is null and ((select private.is_owner()) or ((select private.is_admin()) and role = 'user')));

-- work types
create policy "members see work types" on public.work_types
  for select to authenticated using ((select private.is_member()));
create policy "owners add work types" on public.work_types
  for insert to authenticated with check ((select private.is_owner()));
create policy "owners edit work types" on public.work_types
  for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owners delete work types" on public.work_types
  for delete to authenticated using ((select private.is_owner()));

-- projects
create policy "members see projects" on public.projects
  for select to authenticated using ((select private.is_member()));
create policy "admins create projects" on public.projects
  for insert to authenticated with check ((select private.is_admin()));
create policy "admins edit projects" on public.projects
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "owners delete projects" on public.projects
  for delete to authenticated using ((select private.is_owner()));

-- reports
create policy "members see reports" on public.reports
  for select to authenticated using ((select private.is_member()));
create policy "members file their own reports" on public.reports
  for insert to authenticated
  with check ((select private.is_member()) and user_id = (select auth.uid()));
create policy "authors and admins edit reports" on public.reports
  for update to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())))
  with check ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));
create policy "authors and admins delete reports" on public.reports
  for delete to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));

-- shared report notes
create policy "members see report notes" on public.report_notes
  for select to authenticated using ((select private.is_member()));
create policy "members add report notes" on public.report_notes
  for insert to authenticated
  with check ((select private.is_member()) and user_id = (select auth.uid()));
create policy "authors and admins delete report notes" on public.report_notes
  for delete to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));

-- admin-only notes
create policy "admins see admin notes" on public.admin_notes
  for select to authenticated using ((select private.is_admin()));
create policy "admins add admin notes" on public.admin_notes
  for insert to authenticated
  with check ((select private.is_admin()) and user_id = (select auth.uid()));
create policy "authors and owners delete admin notes" on public.admin_notes
  for delete to authenticated
  using ((select private.is_owner()) or ((select private.is_admin()) and user_id = (select auth.uid())));

-- near misses
create policy "members see near misses" on public.near_misses
  for select to authenticated using ((select private.is_member()));
create policy "members report near misses" on public.near_misses
  for insert to authenticated
  with check ((select private.is_member()) and user_id = (select auth.uid()));
create policy "authors and admins edit near misses" on public.near_misses
  for update to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())))
  with check ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));
create policy "authors and admins delete near misses" on public.near_misses
  for delete to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));

create policy "members see near miss notes" on public.near_miss_notes
  for select to authenticated using ((select private.is_member()));
create policy "members add near miss notes" on public.near_miss_notes
  for insert to authenticated
  with check ((select private.is_member()) and user_id = (select auth.uid()));
create policy "authors and admins delete near miss notes" on public.near_miss_notes
  for delete to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));

-- photos: the file must sit in the uploader's own folder of the "photos" bucket.
create policy "members see photos" on public.photos
  for select to authenticated using ((select private.is_member()));
create policy "members add their own photos" on public.photos
  for insert to authenticated
  with check (
    (select private.is_member())
    and user_id = (select auth.uid())
    and split_part(storage_path, '/', 1) = (select auth.uid())::text
  );
create policy "authors and admins edit photos" on public.photos
  for update to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())))
  with check ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));
create policy "authors and admins delete photos" on public.photos
  for delete to authenticated
  using ((select private.is_member()) and (user_id = (select auth.uid()) or (select private.is_admin())));

-- suggestions
create policy "authors and owners see suggestions" on public.suggestions
  for select to authenticated
  using ((select private.is_owner()) or ((select private.is_member()) and user_id = (select auth.uid())));
create policy "members send suggestions" on public.suggestions
  for insert to authenticated
  with check ((select private.is_member()) and user_id = (select auth.uid()) and status = 'new');
create policy "owners manage suggestions" on public.suggestions
  for update to authenticated using ((select private.is_owner())) with check ((select private.is_owner()));
create policy "owners delete suggestions" on public.suggestions
  for delete to authenticated using ((select private.is_owner()));

-- -----------------------------------------------------------------------------
-- Live updates: let the app subscribe to changes (row-level security still applies).
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.projects, public.reports, public.photos, public.report_notes,
      public.near_misses, public.near_miss_notes;
  end if;
end $$;
