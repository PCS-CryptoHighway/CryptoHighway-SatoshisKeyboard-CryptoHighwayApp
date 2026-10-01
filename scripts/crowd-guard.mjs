#!/usr/bin/env node
// KARAR 21 build guard: no generated crowd in what ships. Every crowd generator in src returns its empty shape before
// it makes a handle or a number when __SK_SIM_CROWD__ is false (vite.config.ts), and the bundler drops the rest. So the
// words and seed strings that only a generator's body carries must not be in dist/. One hit means a path from the
// build to a crowd generator still exists: the build fails.
//
// Usage: node scripts/crowd-guard.mjs [distDir]   (after `vite build`; `npm run build` runs it)
// Exit:  0 clean · 1 a generator body is in the build · 2 not measured (no dist, or no JS in it)

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Each marker lives only inside one generator's body (file in brackets). Keep this list in step with src/sim/*.
// Measured 2026-09-30 with the generators forced on: 24 of these land in the bundle. legend:rival and perps-* don't
// even then (the presenter is dev-only; the perps flow has had no caller since F): kept so a future wire-up fails here.
// K9b (2026-10-01, forced on): the 10 KARAR 29 markers below all land. Three gates have no string in their body
// (recentAlarms, walkBook's invented depth, the empty MANIP_INSTRUMENTS list): tests/crowd-market.test.ts guards them.
export const MARKERS = [
  ['who else is long', 'sim/chat.ts slotMessage (ambient lines)'],
  ['revenge arc loading', 'sim/handles.ts CHAT_AFTER_LOSS'],
  ['chat-react', 'sim/chat.ts reactTo'],
  ['chat-crowd', 'sim/chat.ts crowdReact'],
  ['strike-names', 'sim/field.ts strikeField'],
  [':bots:', 'sim/field.ts playBoard (botsFor)'],
  ['arcade-board', 'sim/arcade.ts arcadeBoard'],
  ['arena-board', 'sim/arena.ts arenaBoard'],
  ['duel-opponent', 'sim/arena.ts duelOpponent'],
  ['ladder:', 'sim/arena.ts leagueLadder'],
  ['manip-board', 'sim/manip-board.ts manipBoard'],
  ['lfa-board', 'sim/lfa.ts lfaBoard'],
  ['merge-fall-board', 'sim/merge-fall.ts mergeFallBoard'],
  [':period:', 'sim/craft-field.ts periodBoard'],
  ['pal-owners', 'sim/community.ts palOwners'],
  ['Profit moved between linked accounts', 'sim/community.ts hallOfChampions'],
  ['legend:keepers', 'sim/legend.ts worldKeepers'],
  ['legend:contenders', 'sim/legend.ts contenders'],
  ['legend:rival', 'sim/legend.ts rivalHandle'],
  ['perps-book', 'sim/perps-flow.ts seedBook'],
  ['perps-open', 'sim/perps-flow.ts slotOpen'],
  ['perps-whale', 'sim/perps-flow.ts whaleLiquidation'],
  ['launch-creator', 'sim/launchpad.ts botLaunch'],
  [':pos:', 'sim/social.ts botPosition'],
  [':friend:', 'screens/Invite.tsx friendFor'],
  [':feed:', 'screens/Arcade.tsx feedLines'],
  ['transparency-open', 'screens/Transparency.tsx ledger model'],
  ['buyback-fill', 'screens/Transparency.tsx fillCurve'],
  // KARAR 29 (K9b): the generated market of manipulation mode, the launchpad crowd and the made-up event list.
  [':manip:', 'sim/manip-market.ts basePrice (seeded crowd valuation)'],
  ['manip-events', 'sim/manip-market.ts botImpacts (whales, pumps, dumps)'],
  [':reaction:', 'sim/manip-market.ts crowdReaction'],
  [':book:', 'sim/manip-market.ts bookAt (invented depth)'],
  [':tape:', 'sim/manip-market.ts tapeAt (crowd prints)'],
  [':flow:', 'sim/launchpad.ts flowsAt (snipers, crowd buys and sells, whales, scheduled rug)'],
  [':holders:', 'sim/launchpad.ts holders die'],
  ['crowd-panic', 'sim/launchpad.ts panicSale (PANIC_SHARE)'],
  ['Harbor City FC', 'sim/events.ts demoMarkets (made-up teams)'],
  ['A demo match with a simulated result', 'sim/events.ts demoMarkets (drawn result)'],
  // W6-topluluk (2026-10-02): the vote, the council, the Hall and the invite page read the game server. The seeded
  // weekly proposals and the old local invite link must not come back into the build.
  [':votes:', 'sim/community.ts proposals (seeded weekly proposals; pastResults calls it)'],
  ['ch1.online/i/', 'screens/Invite.tsx local invite link (the server gives the code and the link)'],
]

function jsFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...jsFiles(p))
    else if (/\.m?js$/.test(name)) out.push(p)
  }
  return out
}

export function scan(dist) {
  if (!existsSync(dist)) return { measured: false, files: 0, hits: [] }
  const files = jsFiles(dist)
  const hits = []
  for (const f of files) {
    const text = readFileSync(f, 'utf8')
    for (const [marker, where] of MARKERS) if (text.includes(marker)) hits.push({ file: f, marker, where })
  }
  return { measured: files.length > 0, files: files.length, hits }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dist = process.argv[2] ?? 'dist'
  const r = scan(dist)
  if (!r.measured) {
    console.error(`crowd-guard: NOT MEASURED: no JavaScript under ${dist}`)
    process.exit(2)
  }
  if (r.hits.length > 0) {
    for (const h of r.hits) console.error(`crowd-guard: ${h.file} carries "${h.marker}" (${h.where})`)
    console.error(`crowd-guard: FAIL: ${r.hits.length} crowd generator marker(s) in the build (KARAR 21)`)
    process.exit(1)
  }
  console.log(`crowd-guard: ok · ${r.files} JS file(s) · ${MARKERS.length} markers · 0 hits`)
}
