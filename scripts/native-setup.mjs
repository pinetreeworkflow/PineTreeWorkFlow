#!/usr/bin/env node
// Creates and configures the Android and iPhone projects from app.config.json.
//
//   npm run native            both platforms
//   npm run native android    one platform
//
// Safe to run again: each change is made only once. The cloud builds run it
// on every build, so the android/ and ios/ folders don't need to be committed.
//
// Environment (all optional):
//   BUILD_NUMBER   whole number that must go up with every store upload (CI sets it)

import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const app = JSON.parse(readFileSync(new URL('../app.config.json', import.meta.url), 'utf8'));
const buildNumber = Number.parseInt(process.env.BUILD_NUMBER ?? '1', 10) || 1;
const wanted = process.argv.slice(2).filter((a) => a === 'android' || a === 'ios');
const platforms = wanted.length ? wanted : ['android', 'ios'];

const run = (cmd) => {
  console.log(`$ ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
};
const edit = (file, fn) => {
  const before = readFileSync(file, 'utf8');
  const after = fn(before);
  if (after !== before) {
    writeFileSync(file, after);
    console.log(`  updated ${file}`);
  }
};
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(app.appId)) {
  console.error(`app.config.json: appId "${app.appId}" must look like com.yourcompany.crewreports (lowercase letters, digits, dots).`);
  process.exit(1);
}
if (!existsSync('dist/index.html')) run('npm run build');

for (const p of platforms) if (!existsSync(p)) run(`npx cap add ${p}`);
run(`npx cap sync ${wanted.length === 1 ? wanted[0] : ''}`.trim());
run(`npx capacitor-assets generate ${platforms.map((p) => `--${p}`).join(' ')} --iconBackgroundColor "${app.themeColor}" --splashBackgroundColor "${app.themeColor}"`);

// ---------------------------------------------------------------- Android
if (platforms.includes('android')) {
  const manifest = 'android/app/src/main/AndroidManifest.xml';
  edit(manifest, (s) => {
    // Email links (sign-up confirmation, password reset) open the app.
    if (!s.includes('<!-- crew: auth links -->')) {
      s = s.replace(
        /(<category android:name="android.intent.category.LAUNCHER" \/>\s*<\/intent-filter>)/,
        `$1

            <!-- crew: auth links -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${app.appId}" />
            </intent-filter>`,
      );
    }
    s = s.replace(/(<!-- crew: auth links -->[\s\S]*?android:scheme=")[^"]*(")/, `$1${app.appId}$2`);
    // Location for photo positions and "use my position" on the map.
    for (const perm of ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']) {
      if (!s.includes(`android.permission.${perm}`)) {
        s = s.replace('<uses-permission android:name="android.permission.INTERNET" />', `<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.${perm}" />`);
      }
    }
    return s;
  });

  edit('android/app/build.gradle', (s) => {
    s = s.replace(/applicationId "[^"]*"/, `applicationId "${app.appId}"`);
    s = s.replace(/versionCode \d+/, `versionCode ${buildNumber}`).replace(/versionName "[^"]*"/, `versionName "${app.version}"`);
    // Release signing from environment variables (set in the build service, never committed).
    if (!s.includes('// crew: release signing')) {
      s = s.replace(
        /(\n\s*buildTypes \{)/,
        `
    // crew: release signing (values come from the build service's secrets)
    signingConfigs {
        release {
            if (System.getenv("ANDROID_KEYSTORE_PATH")) {
                storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }$1`,
      );
      s = s.replace(/(buildTypes \{\s*release \{)/, `$1\n            if (System.getenv("ANDROID_KEYSTORE_PATH")) signingConfig signingConfigs.release`);
    }
    return s;
  });
  edit('android/app/src/main/res/values/strings.xml', (s) =>
    s
      .replace(/(<string name="app_name">)[^<]*(<\/string>)/, `$1${xml(app.appName)}$2`)
      .replace(/(<string name="title_activity_main">)[^<]*(<\/string>)/, `$1${xml(app.appName)}$2`),
  );
}

// ---------------------------------------------------------------- iPhone
if (platforms.includes('ios')) {
  const plist = 'ios/App/App/Info.plist';
  const setKey = (s, key, valueXml) => {
    const re = new RegExp(`(\\t<key>${key}</key>\\s*)(<string>[^<]*</string>|<true/>|<false/>|<array>[\\s\\S]*?\\n\\t</array>)`);
    if (re.test(s)) return s.replace(re, `$1${valueXml}`);
    return s.replace(/\n<\/dict>\s*<\/plist>\s*$/, `\n\t<key>${key}</key>\n\t${valueXml}\n</dict>\n</plist>\n`);
  };
  edit(plist, (s) => {
    s = setKey(s, 'CFBundleDisplayName', `<string>${xml(app.appName)}</string>`);
    // Apple requires a reason for each permission the app asks for.
    s = setKey(s, 'NSCameraUsageDescription', `<string>${xml(app.permissions.camera)}</string>`);
    s = setKey(s, 'NSPhotoLibraryUsageDescription', `<string>${xml(app.permissions.photos)}</string>`);
    s = setKey(s, 'NSLocationWhenInUseUsageDescription', `<string>${xml(app.permissions.location)}</string>`);
    // Only standard HTTPS: answers the export-compliance question for each upload.
    s = setKey(s, 'ITSAppUsesNonExemptEncryption', '<false/>');
    // Email links (sign-up confirmation, password reset) open the app.
    s = setKey(
      s,
      'CFBundleURLTypes',
      `<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLName</key>\n\t\t\t<string>${app.appId}</string>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>${app.appId}</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>`,
    );
    return s;
  });
  edit('ios/App/App.xcodeproj/project.pbxproj', (s) =>
    s
      .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${app.version};`)
      .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${buildNumber};`)
      .replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, `PRODUCT_BUNDLE_IDENTIFIER = ${app.appId};`),
  );
}

console.log(`\nReady: ${platforms.join(' and ')} · ${app.appId} · version ${app.version} (build ${buildNumber})`);
