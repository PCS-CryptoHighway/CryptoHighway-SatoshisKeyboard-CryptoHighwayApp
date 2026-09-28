import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The browser talks only to the game server. In dev, /sk-api is forwarded to it (SK_API_TARGET,
// default the local server). The Origin header is dropped so the server sees a same-origin call.
const SK_API_TARGET = process.env.SK_API_TARGET ?? 'http://localhost:3000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: false },
  server: {
    proxy: {
      '/sk-api': {
        target: SK_API_TARGET,
        ws: true,
        rewrite: (path) => path.replace(/^\/sk-api/, '') || '/',
        configure: (proxy) => {
          proxy.on('proxyReq', (req) => req.removeHeader('origin'))
          proxy.on('proxyReqWs', (req) => req.removeHeader('origin'))
        },
      },
    },
  },
})
