// Every info sheet: what it is, how it works, what it does in this game and its trade-offs (the same sections as
// iOS SKBilgiSayfasi). The text lives on the game server (Server src/content/sk/info/*) and reaches the web through
// scripts/info-tr-al.ts: prose in the `info` i18n namespace, structure in structure.json.
//
// Builder notes are not here, on purpose: the server's product line (`urun`, `urunKarari`), decision reference
// (`kararRef`) and chain badge (`zincir`) are notes about the build, and plan §0.3 keeps every builder note off the
// player's screen. The script does not mirror them and this reader has no field for them: a field that does not
// exist cannot be drawn by mistake (iOS SKBilgiKatalog, same rule).

// The structural part, one per sheet (structure.json).
export type InfoShape = { group: string }

// The sheet as the player reads it, in the live language.
export type InfoEntry = {
  title: string
  what: string
  how: string[]
  // IN THIS GAME: what the sheet's subject does here, today (server `prototip`, catalog key `<id>.connects.here`).
  inGame: string
  tradeoffs?: string[]
}
