import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { versionFile } from './scripts/version-plugin'
import { SK_CORE_ALIAS } from './scripts/sk-core-alias'
import { GAME_BASE, modeAddresses } from './scripts/mode-addresses'

// The browser talks only to the game server. In dev, /sk-api is forwarded to it (SK_API_TARGET,
// default the local server). The Origin header is dropped so the server sees a same-origin call.
const SK_API_TARGET = process.env.SK_API_TARGET ?? 'http://localhost:3000'

export default defineConfig({
  base: GAME_BASE,
  // @ch/sk-core is read from its source (packages/sk-core/src), so the web bundle is built from the same files the
  // package's own build ships.
  resolve: { alias: SK_CORE_ALIAS },
  plugins: [
    react(),
    tailwindcss(),
    versionFile(),
    {
      name: 'sk-mode-addresses',
      configureServer: (server) => void server.middlewares.use(modeAddresses()),
      configurePreviewServer: (server) => void server.middlewares.use(modeAddresses()),
    },
  ],
  // KARAR 21: the in-browser crowd generators never answer outside the test runner (src/sim/crowd.ts).
  define: { __SK_SIM_CROWD__: 'false' },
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
