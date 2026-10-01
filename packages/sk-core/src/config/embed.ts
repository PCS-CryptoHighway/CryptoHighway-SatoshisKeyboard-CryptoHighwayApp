// The same game inside the CryptoHighway app. The RN shell announces itself to the web view it opens with this user
// agent prefix (then its version, e.g. `CryptoHighwayRN/2.0.0`) or by injecting the bridge object below; the web
// (src/core/embed.ts `isEmbedded()`) then leaves out the Pro world and its on-chain lines. ANDROID-MIMARI-NOTU §3.3.
export const EMBED_UA = 'CryptoHighwayRN/'

export const EMBED_BRIDGE = 'CryptoHighwayShell'
