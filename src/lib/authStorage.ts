import { Preferences } from '@capacitor/preferences';
import type { SupportedStorage } from '@supabase/supabase-js';
import { isNative } from './platform';

/**
 * Where the sign-in session is kept. In the phone apps it goes in native
 * storage (iOS can clear a WebView's localStorage when space runs low, which
 * would sign crews out in the field); in browsers it's localStorage.
 */
export const authStorage: SupportedStorage = isNative
  ? {
      getItem: async (key) => (await Preferences.get({ key })).value,
      setItem: async (key, value) => {
        await Preferences.set({ key, value });
      },
      removeItem: async (key) => {
        await Preferences.remove({ key });
      },
    }
  : globalThis.localStorage;
