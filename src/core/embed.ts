// The same game inside the CryptoHighway app (the RN shell's web view). There the Pro world
// (satoshiskeyboard.app) and its on-chain lines are not shown; the shell announces itself
// by its user agent or by the bridge object it injects.
export const EMBED_UA = 'CryptoHighwayRN/'

export function isEmbedded(): boolean {
  if (typeof window === 'undefined') return false
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  return ua.includes(EMBED_UA) || 'CryptoHighwayShell' in window
}
