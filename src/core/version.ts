// Which build is running, and whether a newer one may be offered right now.
// The build stamps __SK_BUILD_SHA__ (scripts/version-plugin.ts); dev and tests run as 'dev'.

declare const __SK_BUILD_SHA__: string | undefined

export const BUILD_SHA: string = typeof __SK_BUILD_SHA__ === 'string' ? __SK_BUILD_SHA__ : 'dev'

// Served next to the assets (/game/version.json), never cached by the server.
export const VERSION_URL = `${import.meta.env?.BASE_URL ?? '/'}version.json`

export const VERSION_POLL_MS = 60_000
// A player who touched the game this recently is in the middle of something.
export const QUIET_MS = 20_000

// Screens where a round lives only in the page: a reload would end it.
const PLAY_SCREENS = ['/arcade', '/merge-fall', '/lfk', '/arena/duel', '/arena/royale', '/btcfall']

// The sha inside a version.json body, or null when the body is not one.
export function servedSha(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null
  const sha = (body as { sha?: unknown }).sha
  return typeof sha === 'string' && sha.length > 0 ? sha : null
}

// A different, known build is being served. A 'dev' page and an 'unknown' build never trigger it.
export function isNewVersion(running: string, served: string | null): boolean {
  if (running === 'dev' || served == null || served === 'unknown') return false
  return served !== running
}

export type BusySnapshot = {
  screen: string // appPath(): the screen without the mode prefix
  overlay: boolean // a cinematic, the real-transaction sheet or an info sheet is open
  livePlay: boolean // a focus session, a duel or an unfinished royale is running
  typing: boolean
  pointerDown: boolean
  lastInputAt: number
  now: number
}

// Never in the middle of something: the offer waits until the player is idle on a calm screen.
export function isBusy(s: BusySnapshot): boolean {
  if (s.overlay || s.livePlay || s.typing || s.pointerDown) return true
  if (s.now - s.lastInputAt < QUIET_MS) return true
  return PLAY_SCREENS.some((p) => s.screen === p || s.screen.startsWith(`${p}/`))
}

// Once offered, the toast only steps aside while a game is on the screen: the player's own taps and typing don't hide it
// (the Reload button is a tap), so the input fields of isBusy are left out.
export function offerHeld(s: Pick<BusySnapshot, 'screen' | 'overlay' | 'livePlay'>): boolean {
  return isBusy({ ...s, typing: false, pointerDown: false, lastInputAt: Number.NEGATIVE_INFINITY, now: 0 })
}
