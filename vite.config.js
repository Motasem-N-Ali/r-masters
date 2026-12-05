import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the project at /<repo>/. Override with BASE_PATH=/ for a custom domain.
const base = process.env.BASE_PATH || '/r-masters/';

export default defineConfig({
  base,
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        map: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin/index.html'),
      },
    },
  },
  plugins: [
    VitePWA({
      injectRegister: false,
      registerType: 'autoUpdate',
      manifest: false,
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,woff2,svg,png,json}'],
        globIgnores: ['**/tiles/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: null,
        // Take control of the page on the first visit so the base map can be cached right away.
        clientsClaim: true,
        skipWaiting: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // The base map: one big file read with HTTP range requests. A full copy is cached
            // once (see warmOfflineCache) and ranges are then sliced from it offline.
            urlPattern: ({ url }) => url.pathname.endsWith('.pmtiles'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tiles',
              cacheableResponse: { statuses: [200] },
              rangeRequests: true,
            },
          },
          {
            // Uploaded images/icons in Supabase Storage.
            urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/public/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'media',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 500 },
            },
          },
        ],
      },
    }),
  ],
});
