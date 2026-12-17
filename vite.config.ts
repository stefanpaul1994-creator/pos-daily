import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH: '/' pentru domeniu propriu, '/pos-daily/' pentru GitHub Pages
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'P•OS Daily',
        short_name: 'P•OS',
        description: 'Personal Operating System',
        lang: 'ro',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#08090B',
        theme_color: '#08090B',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        globIgnores: ['ocr/**', 'prezentare/**'],
        importScripts: ['push-sw.js'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: base + 'index.html',
        navigateFallbackDenylist: [/\/prezentare\//],
        runtimeCaching: [
          {
            // modulul de citire locală (OCR): descărcat o singură dată, apoi disponibil offline
            urlPattern: ({ url }) => url.pathname.includes('/ocr/'),
            handler: 'CacheFirst',
            options: { cacheName: 'ocr', expiration: { maxEntries: 10 } },
          },
          {
            urlPattern: /^https:\/\/(api|geocoding-api)\.open-meteo\.com\/.*/,
            handler: 'NetworkFirst',
            options: { cacheName: 'meteo', networkTimeoutSeconds: 6, expiration: { maxEntries: 40, maxAgeSeconds: 6 * 3600 } },
          },
        ],
      },
    }),
  ],
});
