import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import app from './app.config.json' with { type: 'json' };

export default defineConfig({
  // React + Supabase make up most of the main file; it's cached on the device after the first visit.
  build: { chunkSizeWarningLimit: 700 },
  plugins: [
    react(),
    VitePWA({
      // The service worker is registered from src/main.tsx, and only on the web:
      // inside the Capacitor app the files are already on the device.
      injectRegister: null,
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: app.fullName,
        short_name: app.appName,
        description: 'Daily reports, photos and near misses for land survey crews.',
        theme_color: app.themeColor,
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Cache the app itself so it opens with no signal. Supabase requests are
        // never cached here; offline data goes through src/lib/offline instead.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/privacy\.html$/],
        cleanupOutdatedCaches: true,
        // Map tiles someone has looked at stay on the device for a month, so
        // maps they've seen before still show in the field.
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => request.destination === 'image' && /tile|maps/i.test(url.hostname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 1500, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
