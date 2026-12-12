-- =============================================================================
-- Crew Daily Reports — 3/4: photo storage
--
-- Two private buckets. Files are never public: the app asks for short-lived
-- signed URLs, which only active team members can get.
--
--   photos   <user_id>/<photo_id>.jpg    report and near-miss photos
--   avatars  <user_id>/<anything>.jpg    profile pictures
--
-- Everyone uploads into a folder named after their own user id, which is how
-- the policies below know who owns a file.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('photos',  'photos',  false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('avatars', 'avatars', false,  5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- photos ----------------------------------------------------------------------
create policy "photos: members view" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (select private.is_member()));

create policy "photos: members upload to own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (select private.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Needed so an interrupted offline upload can be retried with upsert.
create policy "photos: members replace own files" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'photos'
    and (select private.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "photos: authors and admins delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'photos'
    and (select private.is_member())
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin()))
  );

-- avatars ---------------------------------------------------------------------
create policy "avatars: members view" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (select private.is_member()));

create policy "avatars: upload own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (select private.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: replace own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (select private.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars: delete own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (select private.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
