import { Capacitor } from '@capacitor/core';

/** True inside the Android / iPhone app built with Capacitor; false in a browser or installed PWA. */
export const isNative = Capacitor.isNativePlatform();
