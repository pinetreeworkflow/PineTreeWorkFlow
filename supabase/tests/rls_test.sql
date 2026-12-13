-- Security tests for the migrations. Run with: npm run test:sql
-- Each check prints PASS or stops the run with FAIL.
\set ON_ERROR_STOP 1
\set QUIET 1
set client_min_messages = notice;

\set owner  '11111111-1111-1111-1111-111111111111'
\set admin  '22222222-2222-2222-2222-222222222222'
\set user1  '33333333-3333-3333-3333-333333333333'
\set user2  '44444444-4444-4444-4444-444444444444'
\set admin2 '55555555-5555-5555-5555-555555555555'
\set stranger '99999999-9999-9999-9999-999999999999'

-- ---------- tiny test helpers ----------
create schema t;
grant usage on schema t to authenticated, anon, supabase_auth_admin;

create function t.login(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false);
$$;
create function t.ok(q text, label text) returns void language plpgsql as $$
begin
  execute q;
  raise notice 'PASS  %', label;
exception when others then
  raise exception 'FAIL  % — expected success, got: %', label, sqlerrm;
end $$;
create function t.blocked(q text, label text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    raise notice 'PASS  % (blocked: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL  % — expected it to be blocked', label;
end $$;
create function t.rows(q text, expected int, label text) returns void language plpgsql as $$
declare n int;
begin
  if q ~* '^\s*select' then
    execute 'select count(*) from (' || q || ') s' into n;
  else
    execute q; get diagnostics n = row_count;
  end if;
  if n <> expected then
    raise exception 'FAIL  % — expected % row(s), got %', label, expected, n;
  end if;
  raise notice 'PASS  % (% row(s))', label, n;
end $$;
grant execute on all functions in schema t to authenticated, anon, supabase_auth_admin;

-- ---------- bootstrap the first owner (as in supabase/seed/first_owner.sql) ----------
insert into public.invitations (email, full_name, role) values ('owner@example.com', 'Olivia Owner', 'owner');

set role supabase_auth_admin;   -- the role Supabase Auth uses to create users
select t.blocked($$insert into auth.users (id, email) values ('99999999-9999-9999-9999-999999999999', 'stranger@example.com')$$,
                 'sign-up without an invitation is rejected');
select t.ok($$insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'Owner@Example.com')$$,
            'invited owner can sign up (email case ignored)');
reset role;

-- ---------- invitations ----------
set role authenticated;
select t.login(:'owner');
select t.rows($$select * from public.profiles where role = 'owner' and full_name = 'Olivia Owner'$$, 1, 'owner profile created from invitation');
select t.ok($$insert into public.invitations (email, full_name, role) values ('admin@example.com', 'Adam Admin', 'admin')$$, 'owner invites an admin');
select t.ok($$insert into public.invitations (email, full_name, role) values ('admin2@example.com', 'Ada Admin', 'admin')$$, 'owner invites a second admin');
select t.blocked($$insert into public.invitations (email, full_name, role) values ('owner@example.com', 'Dup', 'user')$$, 'cannot invite someone who already has an account');
reset role;

set role supabase_auth_admin;
insert into auth.users (id, email) values (:'admin', 'admin@example.com'), (:'admin2', 'admin2@example.com');
reset role;

set role authenticated;
select t.login(:'admin');
select t.blocked($$insert into public.invitations (email, full_name, role) values ('x@example.com', 'X', 'admin')$$, 'admin cannot invite an admin');
select t.blocked($$insert into public.invitations (email, full_name, role) values ('x@example.com', 'X', 'owner')$$, 'admin cannot invite an owner');
select t.ok($$insert into public.invitations (email, full_name, role) values ('user1@example.com', 'Uma User', 'user')$$, 'admin invites a user');
select t.ok($$insert into public.invitations (email, full_name, role) values ('user2@example.com', 'Ulf User', 'user')$$, 'admin invites another user');
select t.ok($$insert into public.invitations (email, full_name, role) values ('pending@example.com', 'Pat Pending', 'user')$$, 'admin invites a third user');
select t.blocked($$update public.invitations set role = 'admin' where email = 'pending@example.com'$$, 'admin cannot promote a pending invitation');
reset role;

set role supabase_auth_admin;
insert into auth.users (id, email) values (:'user1', 'user1@example.com'), (:'user2', 'user2@example.com');
reset role;

set role authenticated;
select t.login(:'user1');
select t.rows($$select * from public.invitations$$, 0, 'users cannot see invitations');
select t.blocked($$insert into public.invitations (email, full_name, role) values ('y@example.com', 'Y', 'user')$$, 'users cannot invite');

-- ---------- profiles ----------
select t.rows($$select * from public.profiles$$, 5, 'members see the whole team');
select t.blocked($$update public.profiles set role = 'owner' where id = auth.uid()$$, 'user cannot change their own role');
select t.blocked($$update public.profiles set full_name = 'Hacker' where id = auth.uid()$$, 'user cannot rename themselves directly');
select t.rows($$update public.profiles set avatar_path = auth.uid() || '/me.jpg' where id = auth.uid()$$, 1, 'user sets their own photo');
select t.rows($$update public.profiles set avatar_path = 'x' where id = '44444444-4444-4444-4444-444444444444'$$, 0, 'user cannot set someone else''s photo');
select t.blocked($$insert into public.profiles (id, email, full_name, role) values (gen_random_uuid(), 'z@z.z', 'Z', 'owner')$$, 'nobody inserts profiles directly');

-- ---------- projects ----------
select t.blocked($$insert into public.projects (name) values ('User Project')$$, 'users cannot create projects');
select t.login(:'admin');
select t.ok($$insert into public.projects (id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Ulysses')$$, 'admin creates a project');
select t.ok($$insert into public.projects (id, name) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Throwaway')$$, 'admin creates another project');
select t.rows($$update public.projects set name = 'Ulysses Phase 2' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 1, 'admin renames a project');
select t.rows($$delete from public.projects where id = 'aaaaaaaa-0000-0000-0000-000000000002'$$, 0, 'admin cannot delete a project');
select t.login(:'user1');
select t.rows($$update public.projects set name = 'Mine' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 0, 'user cannot rename a project');
select t.rows($$select * from public.projects$$, 2, 'users see all projects');

-- ---------- daily reports ----------
select t.ok($$insert into public.reports (id, project_id, user_id, report_date, work_types, tasks)
              values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', auth.uid(), '2026-12-10', '{Control,Staking}', 'Set control points')$$,
            'user files their own report');
select t.ok($$insert into public.reports (id, project_id, user_id, report_date, work_types, tasks)
              values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', auth.uid(), '2026-12-10', '{Control,Staking}', 'Set control points (retry)')
              on conflict (id) do update set tasks = excluded.tasks, work_types = excluded.work_types$$,
            'offline retry of the same report is an upsert');
select t.rows($$select * from public.reports where id = 'bbbbbbbb-0000-0000-0000-000000000001'$$, 1, 'retry did not duplicate the report');
select t.blocked($$insert into public.reports (project_id, user_id, report_date, tasks)
                   values ('aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', '2026-12-10', 'pretending')$$,
                 'user cannot file a report as someone else');
select t.blocked($$insert into public.reports (project_id, report_date, work_types) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-10', '{Teleporting}')$$, 'unknown work type rejected');
select t.blocked($$insert into public.reports (project_id, report_date) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-10')$$, 'empty report rejected');
select t.blocked($$update public.reports set user_id = '44444444-4444-4444-4444-444444444444' where id = 'bbbbbbbb-0000-0000-0000-000000000001'$$, 'author cannot be changed');

select t.login(:'user2');
select t.rows($$update public.reports set tasks = 'vandalized' where id = 'bbbbbbbb-0000-0000-0000-000000000001'$$, 0, 'another user cannot edit my report');
select t.rows($$delete from public.reports where id = 'bbbbbbbb-0000-0000-0000-000000000001'$$, 0, 'another user cannot delete my report');

select t.login(:'admin');
select t.rows($$update public.reports set notes = 'Checked by admin' where id = 'bbbbbbbb-0000-0000-0000-000000000001'$$, 1, 'admin edits a user''s report');
select t.rows($$select * from public.reports where id = 'bbbbbbbb-0000-0000-0000-000000000001' and updated_by = '22222222-2222-2222-2222-222222222222' and user_id = '33333333-3333-3333-3333-333333333333'$$, 1, 'server recorded the editor, author unchanged');
-- Postgres applies the INSERT rule to upserts even when they hit an existing row,
-- so the app saves edits with UPDATE (an "update" item in the offline queue).
select t.blocked($$insert into public.reports (id, project_id, user_id, report_date, work_types, tasks, notes)
              values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', '2026-12-10', '{Control}', 'Set control points', 'Edited offline by admin')
              on conflict (id) do update set work_types = excluded.work_types, tasks = excluded.tasks, notes = excluded.notes$$,
            'an upsert cannot be used to edit someone else''s report, even by an admin');
select t.login(:'user2');
select t.blocked($$insert into public.reports (id, project_id, user_id, report_date, work_types, tasks)
                   values ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', '2026-12-10', '{Control}', 'hijacked')
                   on conflict (id) do update set tasks = excluded.tasks$$,
                 'another user cannot overwrite my report with an upsert');
select t.login(:'admin');

-- ---------- notes ----------
select t.ok($$insert into public.admin_notes (report_id, user_id, body) values ('bbbbbbbb-0000-0000-0000-000000000001', auth.uid(), 'Talk to Uma about overtime')$$, 'admin adds an admin-only note');
select t.login(:'user1');
select t.rows($$select * from public.admin_notes$$, 0, 'users cannot see admin-only notes');
select t.blocked($$insert into public.admin_notes (report_id, user_id, body) values ('bbbbbbbb-0000-0000-0000-000000000001', auth.uid(), 'sneaky')$$, 'users cannot add admin-only notes');
select t.ok($$insert into public.report_notes (id, report_id, user_id, body) values ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', auth.uid(), 'Rain after 2pm')$$, 'user adds a shared note');
select t.ok($$insert into public.report_notes (id, report_id, user_id, body) values ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', auth.uid(), 'Rain after 2pm')
              on conflict (id) do nothing$$, 'offline retry of a note is skipped, not duplicated');
select t.rows($$select * from public.report_notes where id = 'cccccccc-0000-0000-0000-000000000001'$$, 1, 'still one note after the retry');
select t.blocked($$insert into public.report_notes (report_id, user_id, body) values ('bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'forged')
                   on conflict (id) do nothing$$, 'cannot add a note as someone else');
select t.login(:'user2');
select t.rows($$select * from public.report_notes$$, 1, 'everyone sees shared notes');
select t.rows($$delete from public.report_notes where id = 'cccccccc-0000-0000-0000-000000000001'$$, 0, 'another user cannot delete my note');
select t.blocked($$update public.report_notes set body = 'edited' where id = 'cccccccc-0000-0000-0000-000000000001'$$, 'notes cannot be edited');
select t.login(:'admin2');
select t.rows($$select * from public.admin_notes$$, 1, 'other admins see admin-only notes');
select t.rows($$delete from public.admin_notes$$, 0, 'an admin cannot delete another admin''s note');
select t.rows($$delete from public.report_notes where id = 'cccccccc-0000-0000-0000-000000000001'$$, 1, 'admin deletes any shared note');

-- ---------- photos and storage ----------
select t.login(:'user1');
select t.blocked($$insert into public.photos (project_id, report_id, user_id, taken_on, storage_path, filename)
                   values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', auth.uid(), '2026-12-10', '44444444-4444-4444-4444-444444444444/x.jpg', 'x.jpg')$$,
                 'photo row must point into the uploader''s own folder');
select t.ok($$insert into public.photos (id, project_id, report_id, user_id, taken_on, storage_path, filename, lat, lng, location_source)
              values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', auth.uid(), '2026-12-10',
                      '33333333-3333-3333-3333-333333333333/dddddddd-0000-0000-0000-000000000001.jpg', 'Uma_User-261210-000.jpg', 44.97, -93.26, 'photo')$$,
            'user adds a photo with location');
select t.blocked($$update public.photos set storage_path = '33333333-3333-3333-3333-333333333333/other.jpg' where id = 'dddddddd-0000-0000-0000-000000000001'$$, 'photo file path cannot be changed');
select t.blocked($$insert into public.photos (project_id, report_id, user_id, taken_on, storage_path, filename)
                   values ('aaaaaaaa-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', auth.uid(), '2026-12-10', '33333333-3333-3333-3333-333333333333/y.jpg', 'y.jpg')$$,
                 'photo cannot be filed under a different project than its report');
select t.ok($$insert into storage.objects (bucket_id, name) values ('photos', '33333333-3333-3333-3333-333333333333/dddddddd-0000-0000-0000-000000000001.jpg')$$, 'user uploads a file to their own folder');
select t.blocked($$insert into storage.objects (bucket_id, name) values ('photos', '44444444-4444-4444-4444-444444444444/evil.jpg')$$, 'user cannot upload into someone else''s folder');
select t.blocked($$insert into storage.objects (bucket_id, name) values ('photos', 'loose.jpg')$$, 'user cannot upload outside a folder');
select t.login(:'user2');
select t.rows($$select * from storage.objects where bucket_id = 'photos'$$, 1, 'team members can view photo files');
select t.rows($$delete from storage.objects where bucket_id = 'photos'$$, 0, 'another user cannot delete my photo file');
select t.rows($$delete from public.photos where id = 'dddddddd-0000-0000-0000-000000000001'$$, 0, 'another user cannot delete my photo');
select t.login(:'admin');
select t.rows($$delete from storage.objects where bucket_id = 'photos'$$, 1, 'admin deletes any photo file');
select t.rows($$delete from public.photos where id = 'dddddddd-0000-0000-0000-000000000001'$$, 1, 'admin deletes any photo');

-- ---------- near misses ----------
select t.login(:'user1');
select t.ok($$insert into public.near_misses (id, project_id, user_id, occurred_on, title) values ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', auth.uid(), '2026-12-11', 'Truck backed toward tripod')$$, 'user reports a near miss');
select t.ok($$insert into storage.objects (bucket_id, name) values ('photos', '33333333-3333-3333-3333-333333333333/near-miss.jpg')$$, 'user uploads a near-miss photo file');
select t.login(:'user2');
select t.ok($$insert into public.near_miss_notes (near_miss_id, user_id, body) values ('eeeeeeee-0000-0000-0000-000000000001', auth.uid(), 'I saw it too')$$, 'anyone adds a note to a near miss');
select t.rows($$update public.near_misses set title = 'nothing happened' where id = 'eeeeeeee-0000-0000-0000-000000000001'$$, 0, 'another user cannot edit the near miss');

-- ---------- suggestions ----------
select t.login(:'user1');
select t.ok($$insert into public.suggestions (id, user_id, body) values ('ffffffff-0000-0000-0000-000000000001', auth.uid(), 'Add a fuel log')$$, 'user sends a suggestion');
select t.blocked($$insert into public.suggestions (user_id, body, status) values (auth.uid(), 'pre-approved', 'done')$$, 'suggestions always start as New');
select t.rows($$update public.suggestions set status = 'done'$$, 0, 'user cannot mark their suggestion done');
select t.login(:'user2');
select t.rows($$select * from public.suggestions$$, 0, 'users cannot read others'' suggestions');
select t.login(:'admin');
select t.rows($$select * from public.suggestions$$, 0, 'admins cannot read the requests inbox');
select t.login(:'owner');
select t.rows($$update public.suggestions set status = 'saved' where id = 'ffffffff-0000-0000-0000-000000000001'$$, 1, 'owner saves a suggestion for later');
select t.rows($$select * from public.suggestions where status = 'saved' and previous_status = 'new' and status_changed_by = '11111111-1111-1111-1111-111111111111'$$, 1, 'server recorded who changed it');
select t.login(:'user1');
select t.ok($$insert into public.suggestions (id, user_id, body) values ('ffffffff-0000-0000-0000-000000000001', auth.uid(), 'Add a fuel log') on conflict (id) do nothing$$, 'offline retry of a suggestion is skipped, not duplicated');
select t.rows($$select * from public.suggestions where status = 'saved'$$, 1, 'the retry did not reset the owner''s change');

-- ---------- team management functions ----------
select t.login(:'admin');
select t.blocked($$select public.set_member_role('33333333-3333-3333-3333-333333333333', 'admin')$$, 'admin cannot change roles');
select t.blocked($$select public.update_member_name('55555555-5555-5555-5555-555555555555', 'Renamed')$$, 'admin cannot rename another admin');
select t.ok($$select public.update_member_name('33333333-3333-3333-3333-333333333333', 'Uma Q. User')$$, 'admin renames a user');
select t.blocked($$select public.set_member_active('55555555-5555-5555-5555-555555555555', false)$$, 'admin cannot remove another admin');
select t.ok($$select public.set_member_active('44444444-4444-4444-4444-444444444444', false)$$, 'admin removes a user from the team');

select t.login(:'user2');
select t.rows($$select * from public.projects$$, 0, 'a removed person sees no projects');
select t.rows($$select * from public.profiles$$, 1, 'a removed person sees only their own profile');
select t.blocked($$insert into public.reports (project_id, user_id, report_date, tasks) values ('aaaaaaaa-0000-0000-0000-000000000001', auth.uid(), '2026-12-12', 'still here?')$$, 'a removed person cannot file reports');
select t.rows($$select * from storage.objects$$, 0, 'a removed person cannot view photo files');

select t.login(:'user1');
select t.blocked($$select public.set_member_role(auth.uid(), 'owner')$$, 'user cannot promote themselves');
select t.blocked($$select public.set_member_active('44444444-4444-4444-4444-444444444444', true)$$, 'user cannot restore people');

select t.login(:'owner');
select t.blocked($$select public.set_member_role(auth.uid(), 'admin')$$, 'the last owner cannot be demoted');
select t.blocked($$select public.set_member_active(auth.uid(), false)$$, 'owners cannot remove themselves');
select t.ok($$select public.set_member_role('22222222-2222-2222-2222-222222222222', 'owner')$$, 'owner promotes an admin to owner');
select t.ok($$select public.set_member_role(auth.uid(), 'admin')$$, 'with two owners, one can step down');
select t.login(:'admin');
select t.ok($$select public.set_member_active('44444444-4444-4444-4444-444444444444', true)$$, 'owner restores a removed user');
select t.ok($$delete from public.projects where id = 'aaaaaaaa-0000-0000-0000-000000000002'$$, 'owner deletes a project');

-- ---------- deleting your own account ----------
\set leaver '66666666-6666-6666-6666-666666666666'
select t.ok($$insert into public.invitations (email, full_name, role) values ('leaver@example.com', 'Lee Leaver', 'user')$$, 'owner invites someone who will leave');
reset role;
set role supabase_auth_admin;
insert into auth.users (id, email) values (:'leaver', 'leaver@example.com');
reset role;
set role authenticated;
select t.login(:'leaver');
select t.ok($$insert into public.reports (project_id, user_id, report_date, tasks) values ('aaaaaaaa-0000-0000-0000-000000000001', auth.uid(), '2026-12-10', 'Leaver''s last day')$$, 'they file a report');
select t.ok($$select public.delete_my_account()$$, 'anyone can delete their own account');
select t.rows($$select * from public.projects$$, 0, 'after deleting, they see nothing');
select t.login(:'admin');
select t.rows($$select * from public.profiles where id = '66666666-6666-6666-6666-666666666666' and full_name = 'Former team member' and email = '' and not active and avatar_path is null$$, 1, 'their name and email are removed');
select t.rows($$select * from public.reports where user_id = '66666666-6666-6666-6666-666666666666'$$, 1, 'their reports stay as company records');
select t.ok($$insert into public.invitations (email, full_name, role) values ('leaver@example.com', 'Lee Leaver', 'user')$$, 'the same email can be invited again later');
select t.blocked($$select public.delete_my_account()$$, 'the only account owner cannot delete their account');
reset role;
select t.rows($$select * from auth.users where id = '66666666-6666-6666-6666-666666666666'$$, 0, 'their sign-in is deleted');
set role authenticated;
reset role;

-- ---------- anonymous visitors ----------
set role anon;
select t.login(null);
select t.blocked($$select * from public.projects$$, 'anonymous visitors cannot read projects');
select t.blocked($$select * from public.profiles$$, 'anonymous visitors cannot read profiles');
select t.blocked($$select public.set_member_role('33333333-3333-3333-3333-333333333333', 'owner')$$, 'anonymous visitors cannot call team functions');
select t.blocked($$select public.delete_my_account()$$, 'anonymous visitors cannot call account deletion');
reset role;

\echo
\echo 'All security checks passed.'
