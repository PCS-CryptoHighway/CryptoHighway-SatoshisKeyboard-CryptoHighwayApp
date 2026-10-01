import { defineConfig, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { versionFile } from './scripts/version-plugin'
import { SK_CORE_ALIAS } from './scripts/sk-core-alias'

// The game answers at /fun and /ranked (and every screen under them); its files live under /game/.
// In production the server does this (Server src/features/sk-web); here the dev and preview servers do the same.
const GAME_BASE = '/game/'
const MODE_PATH = /^\/(fun|ranked)(\/[^.]*)?$/i

function modeAddresses(): Connect.NextHandleFunction {
  return (req, res, next) => {
    const path = (req.url ?? '/').split('?')[0]
    if (path === '/' || path === '/game' || path === GAME_BASE || path === `${GAME_BASE}index.html`) {
      res.statusCode = 302
      res.setHeader('Location', '/fun')
      res.end()
      return
    }
    if (MODE_PATH.test(path)) req.url = `${GAME_BASE}index.html`
    next()
  }
}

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
