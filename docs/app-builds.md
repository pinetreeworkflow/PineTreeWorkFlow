# Getting the app onto phones and computers

The same code runs everywhere:

| Device | How people get it | Where it's built |
|---|---|---|
| Windows, Mac, Chromebook | Install the web app from the browser (PWA) | Any static web host |
| Android | Google Play | GitHub Actions (in GitHub's cloud) |
| iPhone / iPad | Apple App Store (TestFlight first) | Codemagic (cloud Macs) |

You don't need a Mac or Android Studio. The Android and iPhone projects are generated fresh on every cloud build from two files in this repository:

- **`app.config.json`**: the app id, name, version and the permission texts people see.
- **`scripts/native-setup.mjs`**: adds the sign-in link handling, location permission, privacy texts, version numbers, icons and splash screens.

## 1. Choose the app id (once, before the first store upload)

Open `app.config.json` and change `"appId"` from `com.pinetreeworkflow.crewreports` to a reverse domain you control, e.g. `com.yourcompany.crewreports`. Lowercase letters, digits and dots only. **It can't change once the app is in a store.** Then:

- In Supabase → Authentication → URL Configuration → Redirect URLs, add `com.yourcompany.crewreports://sign-in` and `com.yourcompany.crewreports://reset-password` (see [supabase-setup.md](supabase-setup.md)).
- In `codemagic.yaml`, set `bundle_identifier` to the same id.

Also in `app.config.json`:
- `appName`: the name under the icon (keep it short, about 12 characters).
- `version`: raise it for each release you publish (e.g. `1.0.1`, `1.1.0`). Build numbers go up by themselves.

The icon and splash images are in `assets/` (made from `public/icons/icon.svg`). Replace them with your company's artwork if you like, keeping the same sizes.

## 2. Web app (Windows and Mac)

`npm run build` makes the `dist/` folder. Host it on any static host with HTTPS (Netlify, Vercel, Cloudflare Pages…). Two settings matter:

- **All paths fall back to `index.html`** (the app uses addresses like `/sign-in`). On Netlify that's a `_redirects` file with `/* /index.html 200`; Vercel and Cloudflare Pages do it for single-page apps.
- The host's build settings need `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (and `VITE_PUBLIC_APP_URL` set to the site's own address).

Add the address to Supabase's Site URL and Redirect URLs. People install it from:
- **Windows**: Edge or Chrome → the install icon in the address bar.
- **Mac**: Safari → File → Add to Dock, or Chrome's install icon.

The privacy policy is at `https://<your address>/privacy.html` once you've filled in `public/privacy.html`.

## 3. Android with GitHub Actions

### Test build (no Google account needed yet)

1. In the GitHub repository: **Settings → Secrets and variables → Actions → Variables** tab, add:
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the same values as your `.env.local`; the anon key is public by design)
   - `VITE_PUBLIC_APP_URL`: your web app's address (optional)
2. **Actions** tab → **Android build** → **Run workflow**.
3. When it finishes (about 10 minutes), download the `android-…` artifact. It contains an `.apk` you can install on an Android phone to try (allow "install unknown apps" when asked).

### Google Play builds

1. Create an **upload key** once. On any computer with Java (or in Android Studio: Build → Generate Signed Bundle → Create new), run:
   ```
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
   Keep `upload.jks` and its passwords somewhere safe (a password manager). Never commit it.
2. Turn it into text: `base64 -w0 upload.jks` (Mac: `base64 -i upload.jks`; Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.jks"))`).
3. In GitHub: **Settings → Secrets and variables → Actions → Secrets**, add `ANDROID_KEYSTORE_BASE64` (the text), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload`) and `ANDROID_KEY_PASSWORD`.
4. Run **Android build** again. The artifact now contains a signed `.aab`.
5. In the [Play Console](https://play.google.com/console) ($25 one-time), create the app, turn on **Play App Signing**, and upload the `.aab` to **Testing → Internal testing** first, then Production.

Each run's build number is GitHub's run number, so it always goes up. If Play ever says a version code is already used, add a repository variable `ANDROID_BUILD_OFFSET` (e.g. `100`).

## 4. iPhone without a Mac (Codemagic)

1. Join the **Apple Developer Program** ($99/year) at developer.apple.com. Enroll as an organization to show your company name on the App Store (needs a D-U-N-S number).
2. In **App Store Connect → Apps → +**, create the app with the bundle id from step 1 (register it under Certificates, Identifiers & Profiles → Identifiers if it isn't offered). Note the app's **Apple ID** number (App Information page).
3. In **App Store Connect → Users and Access → Integrations → App Store Connect API**, create a key with the **App Manager** role. Download the `.p8` file (only possible once).
4. Sign up at [codemagic.io](https://codemagic.io) with GitHub and add this repository.
5. In Codemagic: **Team settings → Integrations → Developer Portal → Connect**, enter the key, and name it exactly **Crew Reports** (the name `codemagic.yaml` uses).
6. In the app's **Environment variables**, make a group named `app_settings` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PUBLIC_APP_URL` and `APP_STORE_APPLE_ID` (the number from step 2).
7. Start the **iPhone → TestFlight** workflow. Codemagic creates the signing certificate and profile for you, builds, and uploads to TestFlight. Install **TestFlight** on an iPhone to try it, then submit for review in App Store Connect.

GitHub Actions can also build iPhone apps on its macOS runners, but signing is more manual; Codemagic is simpler without a Mac.

## 5. On your own computer (optional)

Needs Node.js 24 or newer.

```
npm install
npm run native          # creates/updates android/ and ios/ from app.config.json
npm run android         # builds and opens Android Studio (if installed)
```

The `android/` and `ios/` folders are generated, so they're not committed. If you ever need hand-made native changes, remove them from `.gitignore`, commit them, and keep running `npm run native` after changing `app.config.json`.

## 6. Store review

See [store-listing.md](store-listing.md) for the privacy answers, review notes and screenshots.
