import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // La versión nueva se instala sola y se ve al volver a abrir. 'script' solo registra el service worker:
      // no recarga la página, así no corta el temporizador en medio de una sesión.
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      // Se cachea solo la app (JS, CSS, HTML, íconos, fuente). Las respuestas de Supabase no: son datos personales.
      manifest: {
        id: '/',
        name: 'Gymbo',
        short_name: 'Gymbo',
        description: 'Registro de entrenamiento: fuerza, actividades, peso y pasos.',
        lang: 'es',
        display: 'standalone',
        theme_color: '#17191b',
        background_color: '#17191b',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
})
