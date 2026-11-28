/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH lets the same build run at / (local, Netlify) or /<repo>/ (GitHub Pages).
const base = process.env.BASE_PATH ?? '/';

// `--mode https` serves over a self-signed certificate on the LAN so phone cameras work
// (getUserMedia needs a secure context). Normal dev, preview and e2e stay on plain HTTP.
export default defineConfig(({ mode }) => ({
  base,
  server: mode === 'https' ? { host: true } : undefined,
  preview: mode === 'https' ? { host: true } : undefined,
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === 'https' ? [basicSsl({ name: 'ghostdisk-lan' })] : []),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: 'GhostDisk: The Internet You Can Print',
        short_name: 'GhostDisk',
        description: 'Scan paper GhostDisks and resurrect offline apps. No internet required.',
        theme_color: '#07090c',
        background_color: '#07090c',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2,webmanifest}'],
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
    testTimeout: 30000,
  },
}));
