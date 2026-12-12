# Crew Reports (Pine Tree Workflow)

Daily reports, photos, near-miss reports and shared notes for survey crews.
One web app that installs on iPhone, Android, Windows and Mac, and can be wrapped for the
App Store and Google Play with Capacitor.

- **Front end:** Vite + the app in `src/app.js` (ported from the prototype), installable as a PWA.
- **Back end:** Supabase (email/password sign-in, Postgres database, photo storage).
- **Security:** enforced by the database in `supabase/migrations/0001_init.sql`
  (row-level security). Hiding a button is never the only protection.

## 1. Set up Supabase (once)

1. In your Supabase project open **SQL Editor**, paste all of `supabase/migrations/0001_init.sql`, and run it.
2. **Authentication → Providers → Email:** keep Email on. Turn **Confirm email** on.
3. **Authentication → URL Configuration:** set **Site URL** to your app address
   (for now your Vercel address, later your own domain). Add it under **Redirect URLs** too.
4. **Authentication → SMTP Settings:** Supabase's built-in email only sends a few messages an hour.
   Before inviting 200 people, add a real email sender (Resend, Postmark, or similar) here.
5. **Project Settings → API:** copy the **Project URL** and the **anon public** key.
   Never use the `service_role` key anywhere in this project.

## 2. Run it on your computer (optional)

```
cp .env.example .env      # then paste the two values from step 1.5
npm install
npm run dev
```

## 3. Put it online (Vercel)

1. In Vercel choose **Add New → Project** and import this GitHub repository.
2. Under **Environment Variables** add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Deploy. Every push to `main` redeploys automatically.

## 4. First sign-in

1. Open the app, tap **Create account**, and register with your email. Confirm the email, then sign in.
2. The "You don't have access yet" screen offers **Set me up as the account owner** while no owner exists.
   Tap it once. It refuses to run again after the first owner exists.
3. Add people under **Team**: enter a name and role, tap **Create personal link**, and send them the link.
   They create their own account, and the link gives them the role you chose. Each link works once.

## 5. Tests

- `npm run test:db`: runs 43 permission checks against a throwaway local Postgres
  (who can read, edit or delete what; roles; invites; protecting the last owner).
- `node tests/boot_smoke.mjs`: boots the built app against a fake backend (see the header of that file).

## What is not finished yet

- **AI assistant and date-range summary:** turned off (`FEATURES.ai` in `src/app.js`). They need a small
  server function that calls the Anthropic API with a key stored as a Supabase secret.
- **Offline saving:** the app shell opens with no signal, but reports and photos entered offline are not
  queued yet. Next step: queue writes in IndexedDB and send them when the phone is back online.
- **Photo privacy:** photos live in a public Supabase bucket with unguessable file names. Moving to signed
  links is planned before wide rollout.
- **Photo map tiles** come from OpenStreetMap. For heavy use, switch to a paid tile provider.
- **Native shells:** `capacitor.config.json` is ready. Run `npx cap add android` / `npx cap add ios` when
  we set up store builds (iPhone builds run in a cloud build service, since there is no Mac).
- **Data from the prototype** is not migrated; the production app starts empty.
