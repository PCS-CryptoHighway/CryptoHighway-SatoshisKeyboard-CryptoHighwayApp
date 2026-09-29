// The game lives under two addresses: cryptohighway.app/fun and /ranked. The prefix is the mode;
// every screen inside keeps its own path (/terminal, /forge…), so /ranked/terminal is the Ranked terminal.
// Assets load from /game/ (vite base), which both addresses share.

export type ModeBase = '/fun' | '/ranked'

export const MODE_BASE = { fun: '/fun', ranked: '/ranked' } as const satisfies Record<'fun' | 'ranked', ModeBase>

function under(pathname: string, base: string): boolean {
  const p = pathname.toLowerCase()
  return p === base || p.startsWith(`${base}/`)
}

// The address the player came in on. Anything that is not /ranked opens in Fun.
export function baseFromPath(pathname: string): ModeBase {
  return under(pathname, MODE_BASE.ranked) ? MODE_BASE.ranked : MODE_BASE.fun
}

export function modeFromPath(pathname: string): 'fun' | 'ranked' {
  return baseFromPath(pathname) === MODE_BASE.ranked ? 'ranked' : 'fun'
}

// The screen's own path with the mode prefix taken off: '/ranked/arena/duel' → '/arena/duel', '/fun' → '/'.
export function appPath(pathname: string = typeof window === 'undefined' ? '/' : window.location.pathname): string {
  for (const base of [MODE_BASE.fun, MODE_BASE.ranked]) {
    if (under(pathname, base)) return pathname.slice(base.length) || '/'
  }
  return pathname || '/'
}

// The same screen under the other mode's prefix; search and hash stay as they are.
export function withBase(pathname: string, base: ModeBase): string {
  const inner = appPath(pathname)
  return inner === '/' ? base : `${base}${inner}`
}
