import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const apiProxy = { target: 'http://localhost:3000', rewrite: (p: string) => p.replace(/^\/api/, '') };

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'logo.svg', 'apple-touch-icon.png'],
      manifest: {
        // Mismo valor que el id implícito (start_url): las instalaciones previas siguen siendo la misma app. Lo exige navigator.install().
        id: '/',
        name: 'Cultus',
        short_name: 'Cultus',
        description: 'Objetivos, finanzas y fitness personal',
        lang: 'es-ES',
        theme_color: '#0a0a0b',
        background_color: '#0a0a0b',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell is precached; API data is never cached by the service worker (always fresh, auth-scoped).
        navigateFallbackDenylist: [/^\/api\//],
        // Recordatorios: manejo de push y de los toques en la notificación (public/push-sw.js).
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  server: { proxy: { '/api': apiProxy } },
  preview: { proxy: { '/api': apiProxy } },
});
