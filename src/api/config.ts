// Where the game server is, and the build switches that open what talks to it. Every switch is born closed.

// Dev: Vite proxies /sk-api to the local server (vite.config.ts). A deployed build sets VITE_SK_API_BASE.
export const API_BASE: string = (import.meta.env?.VITE_SK_API_BASE as string | undefined) ?? '/sk-api'

export const REQUEST_TIMEOUT_MS = 4_000

// KARAR 21 (store/crowd.ts): the crowd comes from the game server once this is 'server'. Closed until the web can
// sign in (W3 identity); even open, nothing is shown before a session exists, because the server answers 401.
export const CROWD_SERVER: boolean = import.meta.env?.VITE_SK_CROWD === 'server'

// W8: one performance record per visit to the server's existing log endpoint (api/telemetry.ts). Closed by default.
export const TELEMETRY: boolean = import.meta.env?.VITE_SK_TELEMETRY === 'on'

// KARAR 76 (M2 §9 D8): the game server mints nothing, so nothing here offers or shows a mint (the LFK item shelf's
// "To NFT" button, its sheet, a Core NFT mark). The code stays; this opens only when a real server mint exists and the
// button is wired to it.
export const MINT_ON_SERVER: boolean = import.meta.env?.VITE_SK_MINT === 'server'

// W3-kimlik (MIMARI-NOT-WEB-KIMLIK §2): the wallet sheet's in-game tiles (browser extension wallet, mobile wallet QR,
// X) connect to no real wallet on the web, so they are not drawn (KARAR 22 d, WEB §9 D3: a button that does nothing
// is not drawn). The code stays; this opens when a real wallet connector exists and the tiles are wired to it.
export const WALLET_TILES: boolean = import.meta.env?.VITE_SK_WALLET_TILES === 'on'
