# Crew Daily Reports

Daily reports, photos and near misses for land survey crews. One codebase runs as an installable web app (Windows, Mac, any browser) and, wrapped with Capacitor, as Android and iPhone apps for Google Play and the App Store.

- **Front end**: React + TypeScript + Vite, installable as a PWA (`vite-plugin-pwa`)
- **Back end**: Supabase: email/password sign-in, Postgres, private photo storage, row-level security
- **Phones**: Capacitor 9 (iPhone builds on a cloud Mac service, see [docs/app-builds.md](docs/app-builds.md))
- **Offline**: reports and photos save to the device first and upload when there's signal

The original single-file prototype (the "Crew Daily Reports" artifact) is the reference for screens and features.

## What's built so far

- [x] Project structure, PWA setup, Capacitor config, app icons
- [x] Database schema, row-level security and storage rules (`supabase/migrations/`), with 96 automated security checks
- [x] Sign-in screens: sign in, create account (invite-only), forgot / reset password, check email, no access, setup-needed
- [x] Session handling for browsers and phone apps (deep links for email links, native session storage)
- [x] Offline upload queue for reports and photos, with tests
- [x] Home screen: project list (works offline), upload status, sign out
- [x] Project calendar: month grid with a colored dot per person, task counts, near-miss days in yellow, work-type filter with counts, month/year picker, live updates when teammates file
- [x] Daily report form: date, work types, tasks, notes, several entries at once, photos with notes and GPS (from the photo, or the phone's position); edit and delete for the author and admins
- [x] Report details and photo viewer (location link, note, save/share, delete)
- [x] Team screen (owners and admins): Account owners / Admins / Users tabs with counts, search, invite someone and get a ready-to-send message, edit or cancel invitations, rename, change roles (owners), remove and restore people, entry and photo counts
- [x] Near misses: report one (title, details, pictures) from the calendar, open it from its yellow day or the Near misses list, anyone adds notes and pictures, the reporter or an admin deletes it; works offline
- [x] Notes on reports: shared notes everyone sees, and admin-only notes (owners and admins; those days show blue for them); notes work offline and are never duplicated on retry
- [ ] Next: photo map and location picker, photos folder, profile, requests

## Quick start

1. **Set up Supabase**: follow [docs/supabase-setup.md](docs/supabase-setup.md) (create the project, run the 4 SQL files, add yourself as the first owner).
2. **Fill in your keys**: copy `.env.example` to `.env.local` and paste your Supabase Project URL and anon / publishable key. Once the web app is hosted, also set `VITE_PUBLIC_APP_URL` so invitation messages include the link.
3. **Run it**:
   ```
   npm install
   npm run dev
   ```
   Open http://localhost:5173, tap **First time here? Create your account**, and sign up with the email from step 1.

## Roles

Enforced by the database, not just hidden in the app. Details and the exact rules are in `supabase/migrations/20261212000002_security.sql`.

|  | Account owner | Admin | User |
|---|---|---|---|
| See projects, reports, photos, near misses | ✓ | ✓ | ✓ |
| Create / rename projects | ✓ | ✓ | |
| Delete projects | ✓ | | |
| Daily reports & photos | anyone's | anyone's | own |
| Near misses (report, add notes & pictures) | delete any | delete any | delete own |
| Shared notes | add; delete any | add; delete any | add; delete own |
| Admin-only notes | ✓ | ✓ (delete own) | hidden |
| Invite people | any role | Users only | |
| Change roles | ✓ | | |
| Rename / remove people | anyone | Users only | |
| Requests inbox (suggestions) | ✓ | send | send |

- **Invite-only**: on the Team screen an owner or admin enters a name, email and role. The app then gives you a short message to send them by text or email (Copy / Share), telling them to tap "First time here? Create your account" and sign up with that email. Sign-ups from any other email are rejected by the database. (Supabase can't send a custom invitation email without a secret server key, which this app deliberately never holds.)
- **Removing someone** marks them inactive: they lose access immediately, and their reports stay.
- There's always at least one Account owner; the last one can't be demoted or removed.

## How offline saving works

Saving a report never waits for the network. The report rows and resized photos go into an on-device queue (IndexedDB) and upload in order when there's a connection: right away, when signal returns, when the app is reopened, and every minute. Each row gets its id on the device, so if the signal drops halfway through an upload, the retry updates the same row instead of creating a duplicate. Items the server refuses (for example, the person was removed from the team) are set aside so they don't block the rest. The app itself is cached by a service worker, so it opens with no signal once someone has signed in on that device.

Edits and deletions go through the same queue. Unsent work appears on the calendar straight away with a "Waiting" tag, and each project month is kept on the device so the calendar also opens offline. (Edits are sent as updates rather than upserts: Postgres checks the "create" rule on every upsert, which would stop admins from fixing someone else's report.)

Code: `src/lib/offline/` (queue and auto-upload), `src/lib/reports.ts` (saving, editing, deleting) and `src/lib/data/` (loading data with an offline copy).

## Project layout

```
supabase/
  migrations/        4 SQL files: tables, security, storage, team functions (run in order)
  seed/              first_owner.sql: lets the first Account owner in
  tests/             security checks, run against a local Postgres (npm run test:sql)
src/
  auth/              session + profile provider, deep links, friendly error messages
  screens/auth/      sign-in, create account, forgot/reset password, check email, no access
  screens/           home (project list), setup-needed, error screen
  screens/project/   calendar, daily report form, report details, photo viewer, month picker
  screens/team/      Team screen, add person, invitation message, person profile
  lib/               Supabase client, environment check, database types, photo helpers
  lib/offline/       on-device database, upload queue, auto-sync
  lib/data/          project month, team, work types, photo links (each with an offline copy)
  components/        form fields and small shared pieces
public/icons/        app icons (icon.svg is the source; PNGs are generated from it)
docs/                Supabase setup, phone/desktop builds and store notes
capacitor.config.ts  phone app id and name (choose your real app id before adding platforms)
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Run locally at http://localhost:5173 |
| `npm run build` | Type-check and build the web app into `dist/` |
| `npm test` | Unit tests (offline queue, calendar data, team rules and messages, environment check) |
| `npm run test:sql` | Run the migrations on a throwaway local Postgres and check every security rule |
| `npm run cap:sync` | Build and copy into the Android/iPhone projects |
| `npm run cap:android` | Build, sync and open Android Studio |

## Security notes

- The app only ever holds the Supabase **anon / publishable** key, which is safe to ship inside apps. It refuses to start with a secret key.
- `.env.local` is git-ignored. Store-signing keys and App Store Connect API keys belong in the build service's settings, never in this repository.
- Photos are in private buckets; each person can only upload into their own folder.
