# Setting up Supabase

About 15 minutes, all in the Supabase dashboard. No secret keys are needed anywhere in this project.

## 1. Create the project

1. Go to [supabase.com](https://supabase.com), sign in, and click **New project**.
2. Pick the region closest to your crews, choose a strong database password (store it in your password manager; the app never needs it), and create the project.

## 2. Create the tables and security rules

Open **SQL Editor** and run these five files from `supabase/migrations/`, **in this order**. For each one, click **New query**, paste the whole file, and click **Run**:

1. `20261212000001_schema.sql`: tables
2. `20261212000002_security.sql`: roles, row-level security, the invite-only sign-up rule
3. `20261212000003_storage.sql`: the private `photos` and `avatars` buckets
4. `20261212000004_team_functions.sql`: renaming people, changing roles, removing people
5. `20261213000005_account_deletion.sql`: "Delete my account" in the app (required by the app stores), live Requests inbox

Each should finish with "Success. No rows returned."

> If you use the Supabase CLI instead: `npx supabase link --project-ref <ref>` then `npx supabase db push`.

## 3. Let yourself in as the first Account owner

Nobody can sign up without an invitation, including you. Open `supabase/seed/first_owner.sql`, put in **your** name and email, and run it in the SQL Editor. After that you invite everyone else from the app's **👥 Team** screen.

## 4. Sign-in settings

**Authentication → Sign In / Providers → Email**
- Email provider: **on**
- Confirm email: **on** (people must click the link in their inbox before first sign-in)
- Minimum password length: **8** (matches the app)

**Authentication → Sign In / Providers → "Allow new users to sign up": leave this ON.**
That sounds backwards for an invite-only app, but the database rejects every sign-up whose email has no pending invitation (migration 2, `handle_new_user`). Turning it off would block invited people too.

**Authentication → URL Configuration**
- **Site URL**: where the web app will live, e.g. `https://reports.yourcompany.com`. Use `http://localhost:5173` until it's hosted.
- **Redirect URLs**: add all of these:
  - `http://localhost:5173/**`
  - `https://reports.yourcompany.com/**` (your real web address)
  - `com.pinetreeworkflow.crewreports://**` (the phone apps; must match `appId` in `app.config.json`)

## 5. Email delivery (before inviting the crews)

Supabase's built-in email sender is for testing only and has a low hourly limit, so it won't keep up with ~200 people confirming accounts and resetting passwords. Before rollout, set up your own sender under **Authentication → Emails → SMTP Settings** (any transactional email service works: Postmark, Amazon SES, Resend, SendGrid, or your Microsoft 365 / Google Workspace SMTP).

While you're there, you can reword the **Confirm signup** and **Reset password** email templates. Keep the `{{ .ConfirmationURL }}` link in them.

## 6. Connect the app

**Project Settings → API Keys** (or **API**). Copy two values into a new file named `.env.local` in the project folder (copy `.env.example` to start):

```
VITE_SUPABASE_URL=https://<your-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<the anon / publishable key>
```

Use the **anon** or **publishable** key only. It's designed to be built into apps; the row-level security rules are what protect the data. Never use the `service_role` / secret key; the app refuses to start if it finds one.

## Day-to-day notes

- **Removing someone**: use the app's Team screen (it marks them inactive). Their reports and photos stay, they lose all access at once, and you can restore them later.
- **Deleting an account**: people do this themselves in the app (Profile → Delete my account). It removes their sign-in, name, email and picture; their reports stay as "Former team member". If someone asks you to do it for them, remove them on the Team screen, then in the SQL Editor run
  ```sql
  update public.profiles set full_name = 'Former team member', email = '', avatar_path = null, active = false
  where email = 'their@email.com';
  ```
  and delete them under Authentication → Users. (Deleting only under Authentication → Users leaves their name and email on the team list.)
- **Work types** (Control, Boundary, Staking, …) are rows in the `work_types` table. Account owners can change them; old reports keep their values.
- **Deleting a project** (account owners, in the app) removes its photo files from Storage first, then its reports, notes, near misses and photo records. Archiving is the undoable alternative.
- **Checking the rules**: `npm run test:sql` runs 108 security checks against a local Postgres (needs Postgres 16+ installed). Run it after any change to the SQL.
