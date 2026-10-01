#!/usr/bin/env node
// Records real answers of the game server for the api contract tests (tests/api-contract.test.ts): GET only, no token,
// nothing written to the server. Public endpoints give their real 200 bodies; endpoints that need a player give their
// real 401. Each file says where and when it was recorded, and which Server commit the checkout was on (the running
// process's own commit is not readable from outside: that line says so).
//
// Usage: node scripts/sk-api-kaydet.mjs [baseUrl]   (default http://localhost:3000)
// Exit:  0 recorded · 2 not measured (server unreachable)

import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const BASE = process.argv[2] ?? 'http://localhost:3000'
const OUT = join(import.meta.dirname, '..', 'tests', 'fixtures', 'sk-api')

// [file, path]. Klines and the source trail are cut to a few items: the shape is the contract, not the length.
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
  // W8 · the M4 games (all need a player: their real 401 without a token)
  ['m4-lfk-me', '/sk/lfk/me'],
  ['m4-merge-fall-games', '/sk/merge-fall/games'],
  ['m4-merge-fall-board', '/sk/merge-fall/board'],
  ['m4-arena-me', '/sk/arena/me'],
  ['m4-arena-queue', '/sk/arena/queue'],
  ['m4-arena-royale', '/sk/arena/royale'],
  ['m4-arena-board', '/sk/arena/board'],
]

// SK_API_ONLY=<prefix> records only the files whose name starts with it (a slice records its own, not everyone's).
const ONLY = process.env.SK_API_ONLY ?? ''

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
  for (const [name, path] of RECORDS.filter(([n]) => n.startsWith(ONLY))) {
    const res = await fetch(`${BASE}${path}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8_000) })
    const text = await res.text()
    let body
    try {
      body = JSON.parse(text)
    } catch {
      body = { text }
    }
    writeFileSync(join(OUT, `${name}.json`), `${JSON.stringify({ meta: { ...meta, path }, status: res.status, body: trim(name, body) }, null, 2)}\n`)
    console.log(`${res.status} ${path}`)
  }
}

await main()
