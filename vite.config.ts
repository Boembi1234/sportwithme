import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: {
    // Wie die Weiterleitung in netlify.toml
    proxy: {
      '/kalender/swissunihockey-hub': {
        target: 'https://api-hub.swissunihockey.ch',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kalender\/swissunihockey-hub/, '/api/ExternalCalendarAPI'),
      },
      '/kalender/swissunihockey': {
        target: 'https://swissunihockey-api.azurewebsites.net',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kalender\/swissunihockey/, '/api/ExternalCalendarAPI'),
      },
      '/kalender/fvrz': {
        target: 'https://matchcenter.fvrz.ch',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kalender\/fvrz/, '/portaldata/1/nisrd/WebService/verein/calendar.asmx'),
      },
      '/kalender/sihf': {
        target: 'https://www.sihf.ch',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kalender\/sihf/, '/umbraco/GameCenter/Team'),
      },
      '/kalender/basketplan': {
        target: 'https://www.basketplan.ch',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kalender\/basketplan/, '/exportTeamGamesICAL.do'),
      },
      '/kalender/volleyball': {
        target: 'https://volleymanager.volleyball.ch',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kalender\/volleyball/, '/iCal/schedule'),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Sportwithme',
        short_name: 'Sportwithme',
        description: 'Groundhopping für alle Sportarten in der Schweiz.',
        lang: 'de-CH',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Mitteilungen: public/push-sw.js läuft im selben Service Worker
        importScripts: ['/push-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/kalender\//, /^\/willkommen/],
        globIgnores: ['willkommen/**', 'share/**', 'push-sw.js'],
        runtimeCaching: [
          {
            // Kartenkacheln, Schriftzeichen und Stil von OpenFreeMap
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 14 },
            },
          },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'supabase/**/*.test.ts'],
  },
})
