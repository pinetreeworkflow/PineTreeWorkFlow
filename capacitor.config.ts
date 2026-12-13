import type { CapacitorConfig } from '@capacitor/cli';
import app from './app.config.json' with { type: 'json' };

// The app id, name and version live in app.config.json, the one place to change
// them. Choose the real app id (a reverse domain you control, e.g.
// com.yourcompany.crewreports) before the first store upload: it can't change after.
const config: CapacitorConfig = {
  appId: app.appId,
  appName: app.appName,
  webDir: 'dist',
  plugins: {
    SplashScreen: { launchAutoHide: true, backgroundColor: app.themeColor },
  },
};

export default config;
