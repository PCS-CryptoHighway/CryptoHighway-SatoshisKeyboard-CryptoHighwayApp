import { defineConfig, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { versionFile } from './scripts/version-plugin'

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

export default defineConfig({
  base: GAME_BASE,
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
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: false },
})
