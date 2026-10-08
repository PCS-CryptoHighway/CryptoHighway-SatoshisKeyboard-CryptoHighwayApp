import type { Connect } from 'vite'

// The game answers at /fun and /ranked (and every screen under them); its files live under /game/.
// In production the server does this (Server src/features/sk-web); here the dev and preview servers do the same.
export const GAME_BASE = '/game/'
const MODE_PATH = /^\/(fun|ranked)(\/[^.]*)?$/i

export function modeAddresses(): Connect.NextHandleFunction {
  return (req, res, next) => {
    const [path, query] = (req.url ?? '/').split('?') as [string, string?]
    if (path === '/' || path === '/game' || path === GAME_BASE || path === `${GAME_BASE}index.html`) {
      res.statusCode = 302
      // The query rides along: `?lang=tr` picks the language (src/i18n/lang.ts), `?replay` the intro.
      res.setHeader('Location', query ? `/fun?${query}` : '/fun')
      res.end()
      return
    }
    if (MODE_PATH.test(path)) req.url = `${GAME_BASE}index.html`
    next()
  }
}
