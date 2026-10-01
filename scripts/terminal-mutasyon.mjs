#!/usr/bin/env node
// W4-yazma mutation exam: each mutation breaks one promise of the server terminal path; tests/terminal-sunucu.test.ts
// must turn red for every one. The file is restored after each run (also on failure or Ctrl-C).
// Usage: node scripts/terminal-mutasyon.mjs        Exit: 0 all red · 1 a mutation survived · 2 an anchor was not found
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..')
const TEST = 'tests/terminal-sunucu.test.ts'

// [name, file, from, to] — `from` must occur exactly once.
const MUTATIONS = [
  ['M1 signature check skipped', 'src/core/imza.ts', "return (await subtle.verify({ name: 'Ed25519' }, pub, sig, data)) ? 'valid' : 'invalid'", "return 'valid'"],
  ['M2 canonical mode words fun/ranked', 'src/core/imza.ts', "const RULES_MODE = { fun: 'play', ranked: 'craft' } as const", "const RULES_MODE = { fun: 'fun', ranked: 'ranked' } as const"],
  ['M3 key id not checked against the key', 'src/core/imza.ts', "if (hex(await subtle.digest('SHA-256', raw)).slice(0, 16) !== key.keyId) return 'unknown-key'", ''],
  ['M4 waived flag dropped from the record', 'src/core/imza.ts', 'waived: false,', 'waived: true,'],
  ['M5 positions asked without a session', 'src/api/terminal.ts', "apiGet('/sk/terminal/positions', parsePositions, { auth: true, signal })", "apiGet('/sk/terminal/positions', parsePositions, { signal })"],
  ['M6 open sent without a session', 'src/api/terminal.ts', "apiPost('/sk/terminal/positions', o, parsePosition, { auth: true })", "apiPost('/sk/terminal/positions', o, parsePosition, {})"],
  ['M7 half a signature accepted', 'src/api/terminal.ts', 'if (!(signature == null && signatureKeyId == null && signatureVersion == null) && !(signature != null && signatureKeyId != null && signatureVersion != null)) return null', ''],
  ['M8 retried close gets a new key', 'src/store/sunucu/terminal.ts', 'const clientKey = closeKeys.get(id) ?? newKey()', 'const clientKey = newKey()'],
  ['M9 switch born open', 'src/store/sunucu/terminal.ts', "import.meta.env?.VITE_SK_TERMINAL === 'server' ? 'server' : 'local'", "import.meta.env?.VITE_SK_TERMINAL !== 'local' ? 'server' : 'local'"],
  ['M10 a socket close announced twice', 'src/store/sunucu/terminal.ts', 'if (closingHere.delete(t.id)) return', 'closingHere.delete(t.id)'],
  ['M11 browser records titled signed', 'src/screens/terminal/TradeHistory.tsx', "<span>{t('history.title.local')}</span>", "<span>{t('history.title')}</span>"],
  ['M12 Ranked lane computed away from the server', 'src/screens/terminal/CraftPanel.tsx', "useServerLaneBoard(asked ? 'tradeAvg' : null)", 'useServerLaneBoard(null)'],
]

let current = null
const restore = () => {
  if (current) writeFileSync(current.path, current.text)
  current = null
}
process.on('SIGINT', () => {
  restore()
  process.exit(130)
})

let survived = 0
for (const [name, file, from, to] of MUTATIONS) {
  const path = join(ROOT, file)
  const text = readFileSync(path, 'utf8')
  if (text.split(from).length !== 2) {
    console.error(`${name}: anchor not found once in ${file}`)
    process.exit(2)
  }
  current = { path, text }
  writeFileSync(path, text.replace(from, to))
  let out = ''
  let red = false
  try {
    out = execFileSync('npx', ['vitest', 'run', '--project', 'rules', TEST], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (e) {
    red = true
    out = `${e.stdout ?? ''}${e.stderr ?? ''}`
  } finally {
    restore()
  }
  const line = out.split('\n').find((l) => /Tests\s+\d/.test(l))?.trim() ?? '(no summary)'
  console.log(`${red ? 'RED  ' : 'GREEN'} ${name} · ${line}`)
  if (!red) survived += 1
}
console.log(survived === 0 ? `all ${MUTATIONS.length} mutations red` : `${survived} mutation(s) survived`)
process.exit(survived === 0 ? 0 : 1)
