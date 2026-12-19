import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    // Makes the game installable. Built with VITE_OFFLINE=1 it then plays with no connection at all.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Top Deuce',
        short_name: 'Top Deuce',
        description: 'A Big Two card game: empty your hand before three bots do.',
        theme_color: '#f4ecd8',
        background_color: '#f4ecd8',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,mp3,woff2}'],
        // Live game traffic must always reach the server, never the cache.
        navigateFallbackDenylist: [/^\/socket\.io/],
      },
    }),
  ],
  server: {
    port: 5174,
    strictPort: true,
    // Set VITE_LAN=1 to open the dev server to your Wi-Fi, for trying the game on a real phone.
    host: process.env.VITE_LAN === '1',
    // Same-origin socket in dev, so no CORS setup is needed.
    proxy: { '/socket.io': { target: 'http://localhost:3011', ws: true } },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
  },
})
