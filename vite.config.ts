import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development, /api is forwarded to a running deployment (the real API). Override with
// API_TARGET=http://localhost:8080 to use another one.
const apiTarget = process.env.API_TARGET ?? 'https://dashboard.patrick-dev.net'

export default defineConfig({
  plugins: [
    // Generates src/routeTree.gen.ts from the files in src/routes (must come before react())
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
  ],
  server: {
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        // The API refuses changes whose Origin isn't its own address (CSRF protection). The browser
        // sends http://localhost:5173, so the proxy names the API's address instead.
        headers: { origin: new URL(apiTarget).origin },
      },
    },
  },
})
