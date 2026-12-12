-- =============================================================================
-- Run ONCE, after the four migrations, to let the first Account owner in.
--
-- 1. Replace the name and email below with your own.
-- 2. Run this in the Supabase dashboard → SQL Editor.
-- 3. Open the app, tap "First time here? Create your account", and sign up
--    with that same email address.
--
-- After that, add everyone else from the app's Team screen.
-- =============================================================================
insert into public.invitations (email, full_name, role)
values (lower('you@yourcompany.com'), 'Your Name', 'owner');
