import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development, /api is forwarded to a running deployment (the real APIs). Override with
// API_TARGET=http://localhost:5087 to use locally running APIs instead.
const apiTarget = process.env.API_TARGET ?? 'https://dashboard.patrick-dev.net'

export default defineConfig({
  plugins: [
    // Generates src/routeTree.gen.ts from the files in src/routes (must come before react())
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
  ],
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
})
