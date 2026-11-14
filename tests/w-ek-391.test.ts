// Web Blok 391 (w-ek-391; orkestra 571a6c0f 10-22): KARAR 121 wave 1 — no Turkish suffix on an English common noun.
// The guard is tools/ek391/ek_391_guard.py (the same file as iOS · RN · Server; it finds the repo itself):
//   Y1 token/coin + TR suffix 0 (apostrophe or glued) · tier → kademe · lowercase forge' → Quantum Reforge (57 f)
//   Y2 curly ’ 0 in TR values · Y3 every word + ' + TR suffix classified by name; common nouns only on the frozen wave-2
//   base (tools/ek391/ek391_taban.txt) · Y4 anchors (ek391_capa.json) · Y5 unapproved ledger for TR read 87.
//   Y9 (web X36 = Server X34 07cd2cbd · iOS X36 2a9a72b2): no TR suffix GLUED to an English common noun («stopsuz»,
//   «stopun» slipped past Y3's apostrophe pattern). The pattern is byte for byte the Server's and iOS's.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const GUARD = join(ROOT, 'tools/ek391/ek_391_guard.py')
const run = (args: string[]) => spawnSync('python3', ['-I', GUARD, ...args], { encoding: 'utf8', timeout: 60_000, killSignal: 'SIGKILL' })
const y9 = (text: string): string[] => {
  const r = run(['--y9-dene', text])
  expect(r.status, r.stderr).toBe(0)
  return JSON.parse(r.stdout) as string[]
}

describe('w-ek-391 · KARAR 121 wave 1', () => {
  it('ek_391_guard is green', () => {
    const r = run([])
    expect(r.stdout + r.stderr).toMatch(/✅ ek_391/)
    expect(r.status).toBe(0)
  })
})

describe('Y9 · glued suffix (web X36)', () => {
  it('the Onay 237 finds are caught: «stopsuz», «stopun», and a plural on a common noun', () => {
    expect(y9('Bir stopun seni götüreceği yer')).toEqual(['stopun'])
    expect(y9('stopsuz plan')).toEqual(['stopsuz'])
    expect(y9('longlar ve shortlar')).toEqual(['longlar', 'shortlar'])
  })

  it('outside: a word that is itself another word (ticker = tick + er), TR’s own bonus, token/coin (Y1’s), an apostrophe (Y3’s)', () => {
    expect(y9('ticker satırı')).toEqual([])
    expect(y9('bonusu kazandın')).toEqual([])
    expect(y9('tokenlar')).toEqual([])
    expect(y9("stop'un yeri")).toEqual([])
  })

  it('the guard runs Y9 on the TR values themselves: a fixture repo with «stopsuz» in a TR file is red with Y9', () => {
    const kok = mkdtempSync(join(tmpdir(), 'ek391-y9-'))
    try {
      mkdirSync(join(kok, 'src/i18n/tr'), { recursive: true })
      writeFileSync(join(kok, 'src/i18n/tr/fikstur.json'), JSON.stringify({ plan: 'stopsuz plan', ok: 'ticker satırı' }))
      const r = spawnSync('python3', ['-I', GUARD], { encoding: 'utf8', timeout: 60_000, killSignal: 'SIGKILL', env: { ...process.env, SK_EK391_KOK: kok } })
      expect(r.stdout).toContain('Y9 cins isme yapışık ek «stopsuz» (KARAR 121 b): src/i18n/tr/fikstur.json plan')
      expect(r.stdout).not.toContain('«ticker»')
      expect(r.status).toBe(1)
    } finally {
      rmSync(kok, { recursive: true, force: true })
    }
  })

  it('«Pumping» (the Launchpad state’s name, TR = EN approved) is OZEL by name, not a suffix (Y6 küme kararı)', () => {
    expect(y9('Pumping')).toEqual([])
    const src = readFileSync(GUARD, 'utf8')
    expect(src).toContain('"Pumping": ("OZEL", "Launchpad durumunun adı')
    expect(src).toContain('Launch Store Pumping PUMPING\n')
  })

  it('the pattern and the common-noun set are byte for byte iOS’s (and so the Server’s)', () => {
    const ios = process.env.SK_IOS_DIR
    if (!ios) return console.warn('NOT MEASURED: SK_IOS_DIR unset, iOS ek_391_guard not read')
    const theirs = readFileSync(join(resolve(ROOT, ios), 'tools/i18n/ek_391_guard.py'), 'utf8')
    const ours = readFileSync(GUARD, 'utf8')
    const block = (s: string) => s.slice(s.indexOf('Y9_TR_SOZU = '), s.indexOf('META = re.compile('))
    const cins = (s: string) => s.slice(s.indexOf('CINS = kume("""'), s.indexOf('""")', s.indexOf('CINS = kume("""')))
    expect(block(ours).length).toBeGreaterThan(400)
    expect(block(ours)).toBe(block(theirs))
    expect(cins(ours)).toBe(cins(theirs))
    // X36's multi-underscore TR field (oda_satiri_TR) is read as TR here too.
    expect(ours).toContain('TR_ALAN = re.compile(r"(^|\\.)(tr|TR|trMetin|[A-Za-z][A-Za-z_]*_TR)(\\.|\\[|$)")')
  })
})
