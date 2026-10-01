// The same game inside the CryptoHighway app (the RN shell's web view). There the Pro world
// (satoshiskeyboard.app) and its on-chain lines are not shown; the shell announces itself
// by its user agent or by the bridge object it injects. Both names are the shell's contract
// in @ch/sk-core (config/embed.ts), which the RN shell reads too.
import { EMBED_BRIDGE, EMBED_UA } from '@ch/sk-core/config/embed'

export { EMBED_UA }

export function isEmbedded(): boolean {
  if (typeof window === 'undefined') return false
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  return ua.includes(EMBED_UA) || EMBED_BRIDGE in window
}
