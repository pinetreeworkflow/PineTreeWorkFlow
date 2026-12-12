import type { CapacitorConfig } from '@capacitor/cli';

// IMPORTANT: choose your real app id before running `npx cap add android` /
// `npx cap add ios`. It's permanent once the app is on the stores. Use a reverse
// domain you control, e.g. com.yourcompany.crewreports. If you change it, also
// change NATIVE_URL_SCHEME in src/config.ts to the same value.
const config: CapacitorConfig = {
  appId: 'com.pinetreeworkflow.crewreports',
  appName: 'Crew Reports',
  webDir: 'dist',
  plugins: {
    SplashScreen: { launchAutoHide: true },
  },
};

export default config;
