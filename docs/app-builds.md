# Getting the app onto phones and computers

The same code runs everywhere:

| Device | How people get it | What you need |
|---|---|---|
| Windows, Mac, Chromebook | Install the web app from the browser (PWA) | Web hosting |
| Android | Google Play (or install the web app from Chrome) | Android Studio on your Windows PC, Google Play developer account |
| iPhone / iPad | Apple App Store (or Safari → Share → Add to Home Screen) | A cloud Mac build service, Apple Developer Program membership |

Capacitor 9 needs **Node.js 24 or newer** on whatever machine runs the build.

## 1. Web app (Windows and Mac)

`npm run build` produces the `dist/` folder. Host it on any static host with HTTPS, for example Netlify, Vercel or Cloudflare Pages. One setting matters: **all paths must fall back to `index.html`** (the app uses addresses like `/sign-in` and `/reset-password`). On Netlify that's a `_redirects` file with `/* /index.html 200`; Vercel and Cloudflare Pages do it automatically for single-page apps.

Then add the address to Supabase's Site URL and Redirect URLs ([supabase-setup.md](supabase-setup.md), step 4).

People install it from:
- **Windows**: Edge or Chrome → the install icon in the address bar.
- **Mac**: Safari → File → Add to Dock, or Chrome's install icon.

## 2. Choose the app id (once, before anything else)

`capacitor.config.ts` has `appId: 'com.pinetreeworkflow.crewreports'`. Change it now to a reverse domain you control (e.g. `com.yourcompany.crewreports`). It **cannot change** once the app is in the stores. Use the same value for `NATIVE_URL_SCHEME` in `src/config.ts` and in Supabase's Redirect URLs.

## 3. Android (from your Windows PC)

1. Install [Android Studio](https://developer.android.com/studio) and Node.js 24.
2. In the project folder:
   ```
   npm install
   npx cap add android        # once; creates the android/ folder (commit it)
   npm run cap:android        # builds, copies into android/, opens Android Studio
   ```
3. Add the sign-in link handler to `android/app/src/main/AndroidManifest.xml`, inside the main `<activity>`:
   ```xml
   <intent-filter android:autoVerify="false">
     <action android:name="android.intent.action.VIEW" />
     <category android:name="android.intent.category.DEFAULT" />
     <category android:name="android.intent.category.BROWSABLE" />
     <data android:scheme="com.pinetreeworkflow.crewreports" />
   </intent-filter>
   ```
4. Photos record where they were taken, so add location permission to the same file, above `<application>`:
   ```xml
   <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
   <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
   ```
5. Run it on a phone with USB debugging, or in the emulator.
6. For Google Play: **Build → Generate Signed App Bundle**, then upload the `.aab` in the [Play Console](https://play.google.com/console). Keep the signing key safe; Play App Signing is recommended.

## 4. iPhone without a Mac

Apple only builds iPhone apps on macOS, so a cloud service runs the Mac part. Two good options:

- **Codemagic** (codemagic.io): has a Capacitor/Ionic workflow, a free monthly allowance of Mac build minutes, and handles signing with an App Store Connect API key. It can upload straight to TestFlight.
- **GitHub Actions** with a `macos` runner: free minutes are limited for private repositories and Mac minutes count extra, but everything stays in GitHub.

Either way you need:
1. An **Apple Developer Program** membership (enroll at developer.apple.com, as an organization if you want your company name on the App Store).
2. An **App Store Connect API key** (App Store Connect → Users and Access → Integrations). You enter it in the build service's settings, never in this repository.
3. The app record in App Store Connect with the same bundle id as `appId`.

The `ios/` folder can be generated on Windows with `npx cap add ios` and committed. CocoaPods/Swift package steps then run on the cloud Mac. Add the URL scheme (same value as `appId`) under the app target's **Info → URL Types**, and these privacy texts to `ios/App/App/Info.plist`, which Apple requires because the app uses the camera, photos and location:

- `NSCameraUsageDescription`: "Take photos of site work for your daily report."
- `NSPhotoLibraryUsageDescription`: "Attach photos of site work to your daily report."
- `NSLocationWhenInUseUsageDescription`: "Record where site photos were taken."

## 5. Store review: things to have ready

- **Account deletion (Apple)**: Apple requires apps that let people create an account to also let them start deleting it from inside the app. Plan an in-app "Delete my account" request before App Store submission.
- **Apple's "minimum functionality" rule**: apps that are only a website in a wrapper can be rejected. Offline saving, camera, GPS-tagged photos and maps help here; say so in the review notes.
- **Review login**: both stores need a working test account. Invite a reviewer email as a User and put the password in the review notes.
- **Privacy policy URL and data-safety forms**: you'll declare email, name, photos and precise location (used for app functionality, not tracking).
