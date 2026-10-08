#!/usr/bin/env node
// The first-launch notice's fallback, mirrored from the game server (iOS `DisclaimerViewModel` fallback · RN
// `tools/sk-uyanis/ayna.mjs`). The server's `src/features/app/disclaimer.config.ts` is compiled and EVALUATED, so the
// fallback text is the server's own `join('\n\n')` output byte for byte, never a hand copy. The legal text is the
// server's: nothing here edits it. The web shows the server's answer; this file is read only when no answer comes.
//
// Usage: node scripts/yasal-ayna.mjs [--check] [serverRoot] [rev]   (default ../Server, rev `sk`)
// Exit:  0 written / equal · 1 differs (--check) · 2 not measured (no server checkout)

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import vm from 'node:vm'

const args = process.argv.slice(2)
const CHECK = args.includes('--check')
const [SERVER = join(import.meta.dirname, '..', '..', 'Server'), REV = 'sk'] = args.filter((a) => a !== '--check')
const SOURCE = 'src/features/app/disclaimer.config.ts'
const OUT = join(import.meta.dirname, '..', 'src', 'content', 'legal', 'disclaimer.mirror.json')

if (!existsSync(SERVER)) {
  console.error(`not measured: ${SERVER} does not exist`)
  process.exit(2)
}
const git = (...a) => execFileSync('git', ['-C', SERVER, ...a], { encoding: 'utf8' })
const commit = git('rev-parse', REV).trim()
const source = git('show', `${commit}:${SOURCE}`)

const ts = createRequire(import.meta.url)('typescript')
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText
const mod = { exports: {} }
vm.runInNewContext(js, { module: mod, exports: mod.exports, require: () => ({}) })
const { DEFAULT_DISCLAIMERS: en, DEFAULT_DISCLAIMERS_TR: tr } = mod.exports
if (!en?.firstLaunch?.body || !tr?.firstLaunch?.body) {
  console.error(`${SOURCE}: DEFAULT_DISCLAIMERS(_TR) not readable`)
  process.exit(1)
}

const text = (o) => JSON.stringify(o, null, 2) + '\n'
const next = text({ source: `Server ${commit.slice(0, 8)} ${SOURCE}`, en, tr })
if (CHECK) {
  const now = existsSync(OUT) ? readFileSync(OUT, 'utf8') : ''
  // The recorded commit may be older; only the texts must be equal.
  const strip = (s) => (s ? text({ ...JSON.parse(s), source: '' }) : '')
  if (strip(now) !== strip(next)) {
    console.error(`differs from Server ${commit.slice(0, 8)}: run node scripts/yasal-ayna.mjs`)
    process.exit(1)
  }
  console.log(`equal to Server ${commit.slice(0, 8)} ${SOURCE}`)
} else {
  writeFileSync(OUT, next)
  console.log(`written from Server ${commit.slice(0, 8)} ${SOURCE}`)
}
