#!/usr/bin/env node
// Records real answers of the game server for the api contract tests (tests/api-contract.test.ts): GET only, no token,
// nothing written to the server. Public endpoints give their real 200 bodies; endpoints that need a player give their
// real 401. Each file says where and when it was recorded, and which Server commit the checkout was on (the running
// process's own commit is not readable from outside: that line says so).
//
// Usage: [SK_API_ONLY=a,b] node scripts/sk-api-kaydet.mjs [baseUrl]   (default http://localhost:3000)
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
  // W5-ilerleme: the player's progress (all need a player → 401 without a token)
  ['sk-streak', '/sk/streak'],
  ['sk-path', '/sk/path'],
  ['sk-cutoff-next', '/sk/cutoff/next'],
  ['sk-cutoff-history', '/sk/cutoff/history?limit=5'],
  ['sk-cutoff-window', '/sk/cutoff/2026-09-30'],
  ['sk-boards-me', '/sk/boards/me'],
  ['quests-home', '/quests/home'],
]

// SK_API_ONLY=name,name records only those files (a slice adds its own without re-recording the others).
const ONLY = process.env.SK_API_ONLY ? new Set(process.env.SK_API_ONLY.split(',')) : null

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
  for (const [name, path] of RECORDS) {
    if (ONLY && !ONLY.has(name)) continue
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
