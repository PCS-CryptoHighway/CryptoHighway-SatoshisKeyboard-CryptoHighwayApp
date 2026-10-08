#!/usr/bin/env node
// Records real answers of the game server for the api contract tests (tests/api-contract.test.ts): GET only, no token,
// nothing written to the server. Public endpoints give their real 200 bodies; endpoints that need a player give their
// real 401. Each file says where and when it was recorded, and which Server commit the checkout was on (the running
// process's own commit is not readable from outside: that line says so).
//
// Usage: node scripts/sk-api-kaydet.mjs [baseUrl] [name ...]   (default http://localhost:3000; with names, only those
//        records are taken again and every other fixture stays as it was recorded)
//        SK_API_ONLY=name1,name2 (or one prefix: SK_API_ONLY=m4-) records only those files (the others stay as they were recorded).
// Exit:  0 recorded · 2 not measured (server unreachable)

import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [BASE_ARG, ...ONLY] = process.argv.slice(2)
const BASE = BASE_ARG ?? 'http://localhost:3000'
const OUT = join(import.meta.dirname, '..', 'tests', 'fixtures', 'sk-api')

// [file, path, headers?]. Klines and the source trail are cut to a few items: the shape is the contract, not the length.
export const RECORDS = [
  ['sk-time', '/sk/time'],
  ['sk-bootstrap', '/sk/bootstrap'],
  ['sk-kaynak-izi', '/sk/kaynak-izi'],
  ['market-prices', '/market/prices'],
  ['market-chart-1m', '/market/chart?symbol=BTC&interval=1m'],
  ['market-klines-btc', '/market/klines?symbol=BTC&interval=1m&limit=5'],
  ['market-klines-bad-symbol', '/market/klines?symbol=XXX&interval=1m&limit=5'],
  ['sk-terminal-board', '/sk/terminal/board'],
  ['sk-boards', '/sk/boards?lane=play&window=today'],
  ['sk-flow', '/sk/flow'],
  ['sk-events', '/sk/events'],
  ['chat-history', '/chat/history?channel=world&limit=5'],
  ['user-notifications', '/users/me/notifications?limit=5'],
  ['fun-web', '/fun'],
  // W4-yazma: the terminal's read endpoints (its writes are never recorded; their contract is the server's source,
  // tests/terminal-sunucu.test.ts).
  ['sk-terminal-markets', '/sk/terminal/markets'],
  ['sk-terminal-signing-key', '/sk/terminal/signing-key'],
  ['sk-terminal-positions', '/sk/terminal/positions'],
  ['sk-terminal-trades', '/sk/terminal/trades?limit=5'],
  // W5 economy (api/ekonomi.ts): every one needs a player, so without a token each records its real 401.
  ['sk-wallet', '/sk/wallet'],
  ['sk-forge-items', '/sk/forge/items'],
  ['sk-forge-log', '/sk/forge/log?limit=20'],
  ['sk-forge-seeds', '/sk/forge/seeds'],
  ['sk-packs', '/sk/packs'],
  ['sk-packs-openings', '/sk/packs/openings'],
  // W5-ilerleme: the player's progress (all need a player → 401 without a token)
  ['sk-streak', '/sk/streak'],
  ['sk-path', '/sk/path'],
  ['sk-cutoff-next', '/sk/cutoff/next'],
  ['sk-cutoff-history', '/sk/cutoff/history?limit=5'],
  ['sk-cutoff-window', '/sk/cutoff/2026-09-30'],
  ['sk-boards-me', '/sk/boards/me'],
  ['quests-home', '/quests/home'],
  // W6 · the community surfaces (src/api/topluluk.ts): all need a player, so without a token they are the real 401.
  ['sk-legend', '/sk/legend'],
  ['sk-council', '/sk/council'],
  ['sk-council-me', '/sk/council/me'],
  ['sk-vote', '/sk/vote'],
  ['sk-vote-results', '/sk/vote/results'],
  ['sk-hall', '/sk/hall'],
  ['sk-invite', '/sk/invite'],
  ['sk-gifts', '/sk/gifts'],
  ['sk-transparency', '/sk/transparency'],
  ['sk-transparency-day', '/sk/transparency/day/2026-10-01'],
  // W8 · the M4 games (all need a player: their real 401 without a token)
  ['m4-lfk-me', '/sk/lfk/me'],
  ['m4-merge-fall-games', '/sk/merge-fall/games'],
  ['m4-merge-fall-board', '/sk/merge-fall/board'],
  ['m4-arena-me', '/sk/arena/me'],
  ['m4-arena-queue', '/sk/arena/queue'],
  ['m4-arena-royale', '/sk/arena/royale'],
  ['m4-arena-board', '/sk/arena/board'],
  // The first-launch notice (api/legal.ts): public, answered in the asked language with its policy version.
  ['app-disclaimer-en', '/app-disclaimer', { 'Accept-Language': 'en' }],
  ['app-disclaimer-tr', '/app-disclaimer', { 'Accept-Language': 'tr' }],
]
// Only some records, the others stay as they were recorded: names after the base URL (ONLY), or SK_API_ONLY as a list
// name1,name2 or as one prefix (SK_API_ONLY=m4- takes every m4-* file) — a slice records its own, not everyone's.
const ONLY_ENV = process.env.SK_API_ONLY ?? ''
const picked = (name) =>
  (ONLY.length === 0 && ONLY_ENV === '') ||
  ONLY.includes(name) ||
  (ONLY_ENV !== '' && (ONLY_ENV.split(',').includes(name) || name.startsWith(ONLY_ENV)))

function serverCommit() {
  try {
    const dir = join(import.meta.dirname, '..', '..', 'Server')
    return execFileSync('git', ['-C', dir, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim()
  } catch {
    return 'not measured'
  }
}

function trim(name, body) {
  if (name === 'sk-kaynak-izi' && Array.isArray(body?.kayitlar)) return { ...body, kayitlar: body.kayitlar.slice(0, 6) }
  if (name === 'market-chart-1m' && Array.isArray(body?.data)) return { ...body, data: body.data.slice(-5) }
  return body
}

async function main() {
  try {
    await fetch(`${BASE}/sk/time`, { signal: AbortSignal.timeout(4_000) })
  } catch {
    console.error(`not measured: ${BASE} does not answer`)
    process.exit(2)
  }
  mkdirSync(OUT, { recursive: true })
  const meta = { recordedAt: new Date().toISOString(), base: BASE, serverCheckout: serverCommit(), processCommit: 'not measurable from outside' }
  for (const [name, path, headers = {}] of RECORDS.filter(([name]) => picked(name))) {
    const res = await fetch(`${BASE}${path}`, { headers: { Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(8_000) })
    const text = await res.text()
    let body
    try {
      body = JSON.parse(text)
    } catch {
      body = { text }
    }
    writeFileSync(join(OUT, `${name}.json`), `${JSON.stringify({ meta: { ...meta, path, ...(Object.keys(headers).length ? { headers } : {}) }, status: res.status, body: trim(name, body) }, null, 2)}\n`)
    console.log(`${res.status} ${path}`)
  }
}

await main()
