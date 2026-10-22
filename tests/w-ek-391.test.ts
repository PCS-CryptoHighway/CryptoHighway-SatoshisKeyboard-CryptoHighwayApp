// Web Blok 391 (w-ek-391; orkestra 571a6c0f 10-22): KARAR 121 wave 1 — no Turkish suffix on an English common noun.
// The guard is tools/ek391/ek_391_guard.py (the same file as iOS · RN · Server; it finds the repo itself):
//   Y1 token/coin + TR suffix 0 (apostrophe or glued) · tier → kademe · lowercase forge' → Quantum Reforge (57 f)
//   Y2 curly ’ 0 in TR values · Y3 every word + ' + TR suffix classified by name; common nouns only on the frozen wave-2
//   base (tools/ek391/ek391_taban.txt) · Y4 anchors (ek391_capa.json) · Y5 unapproved ledger for TR read 87.
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')

describe('w-ek-391 · KARAR 121 wave 1', () => {
  it('ek_391_guard is green', () => {
    const r = spawnSync('python3', ['-I', join(ROOT, 'tools/ek391/ek_391_guard.py')], { encoding: 'utf8' })
    expect(r.stdout + r.stderr).toMatch(/✅ ek_391/)
    expect(r.status).toBe(0)
  })
})
