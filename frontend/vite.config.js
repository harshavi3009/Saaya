import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_PROXY_TARGET || 'http://localhost:8000'
  return {
    plugins: [
      react(),
      tailwindcss(), // REQUIRED: without it none of the Tailwind classes or the theme are generated
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'Saaya',
          short_name: 'Saaya',
          description: 'Always with Ma, even when we can\'t be.',
          theme_color: '#0d0d11',
          background_color: '#0d0d11',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      }),
    ],
    server: {
      allowedHosts: ['.trycloudflare.com'], // lets `cloudflared tunnel` links open the dev server
      proxy: {
        '/api': { target, changeOrigin: true },
        '/ws': { target, ws: true, changeOrigin: true },
      },
    },
    build: {
      minify: 'esbuild', // Avoid lightningcss issue on Windows
      cssMinify: 'esbuild',
    },
  }
})
