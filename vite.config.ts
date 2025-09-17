import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { VitePWA } from 'vite-plugin-pwa'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      devOptions: {
        enabled: false
      },
      manifest: {
        name: 'Heads Up Game',
        short_name: 'HeadsUp',
        description: 'Accelerometer-powered Heads Up card game for mobile devices',
        start_url: '/',
        display: 'standalone',
        background_color: '#111827',
        theme_color: '#3B82F6',
        orientation: 'landscape',
        scope: '/',
        icons: [
          {
            src: '/logo192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/logo512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ],
        categories: ['games', 'entertainment'],
        lang: 'en-US'
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /.*\/decks\.json$/,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'decks-cache',
              expiration: { maxEntries: 1, maxAgeSeconds: 24 * 60 * 60 }
            }
          }
        ]
      }
    })
  ],
  server: {
    port: 5173,
    host: true, // Allow external connections
    allowedHosts: [
      'localhost',
      '.ngrok-free.app', // Allow all ngrok-free.app subdomains
      '.ngrok.io', // Allow all ngrok.io subdomains
    ],
    headers: {
      'Permissions-Policy': 'accelerometer=(self), gyroscope=(self)'
    }
  },
})
