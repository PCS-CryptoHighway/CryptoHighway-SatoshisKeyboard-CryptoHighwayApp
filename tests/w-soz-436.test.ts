// Web Blok 436-W (KARAR 131, DERSLER 319; Server 436-S, TR read 100): the cost is spent, the material is used up.
// Server 436 (origin/sk-server-soz-436 1fc47b3d) rewrote four player sentences so the two roles carry two verbs: the
// Quantum Reforge fail note (`engel.rules.ts` KAYIP_BEYANI, sent as `failNote` by GET /sk/forge/preview) and three ⓘ
// lines (forge.recipe.nasil[1], forge.chance.nasil[3], ch.pro.edge.nasil[3]). TR read 100 approved all seven rows. The
// web copies the bytes (never rewrites them): the fail note by hand, the ⓘ lines through scripts/info-tr-al.ts.
//   H1 recipe.failNote = the Server KAYIP_BEYANI, EN and TR (sha pinned by TR read 100); «bedeller» is gone.
//   H2 the three ⓘ lines = the Server catalog at 436, EN and TR (sha pinned); the mirror is generated at 436.
//   H3 KARAR 131: each sentence carries both verbs (used up + spent / tüketilir + harcanır) and no consumed/tükenir.
//   H4 TR (KARAR 81): the Server twin's read (TR read 100) approved the bytes; none waits in the ledger.
// Web Blok 471 (KARAR 133 S1, Server 466 fee80f77, TR read 116): the TR cost became «bedel» — KAYIP_BEYANI and the two forge
// ⓘ lines say «bedeller harcanır» now. The 436 verbs hold (tüketilir + harcanır); the bytes and the Server ref move to 466,
// and the TR guard bans «maliyet» beside the material instead of «bedeller» (KARAR 133 a).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { listedOrRead } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const json = <T>(rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const S436 = process.env.SK_SOZ_436_REF ?? 'ebdff89a' // Server origin/sk-server-soz-436 (1fc47b3d wrote the bytes; ebdff89a = its ledger commit, same bytes)
const S466 = process.env.SK_SOZ_466_REF ?? 'fee80f77' // Server origin/sk (Blok 466, KARAR 133 S1 «bedel», TR read 116)
const show = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', SERVER, 'show', `${S466}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

/** TR read 100 (EN) and TR read 116 #6 (TR, 466): [EN, TR] bytes and sha256 prefixes. */
const FAIL = { en: 'On failure the item never burns. Materials are used up, costs are spent.', tr: 'Başarısızlıkta eşya asla yanmaz. Malzemeler tüketilir, bedeller harcanır.' }
const FAIL_SHA = { en: '0dba066155dd', tr: '9e60021b6d83' }
/** web info key → [Server group, Server page, line], with the TR read 100 sha of EN and the TR read 100/116 sha of TR. */
const INFO = [
  { web: 'forge.recipe.how.1', grup: 'forge', sayfa: 'forge.recipe', i: 1, en: 'f764512977f6', tr: 'e22af2891266' }, // TR 466 (read 116 #1)
  { web: 'forge.chance.how.3', grup: 'forge', sayfa: 'forge.chance', i: 3, en: 'f764512977f6', tr: 'e22af2891266' }, // TR 466 (read 116 #2)
  { web: 'ch.pro.edge.how.3', grup: 'ch', sayfa: 'ch.pro.edge', i: 3, en: '8ab15f1f1dae', tr: 'f82e9df3bf02' },
] as const
const serverLine = (lang: 'en' | 'tr', grup: string, sayfa: string, i: number): string | null => {
  const t = show(lang === 'en' ? `src/content/sk/info/${grup}.icerik.json` : `src/content/sk/info-tr/${grup}.icerik.tr.json`)
  return t == null ? null : ((JSON.parse(t) as { sayfalar: Record<string, { nasil: string[] }> }).sayfalar[sayfa]?.nasil[i] ?? null)
}

describe('H1 · the Quantum Reforge fail note', () => {
  it('H1-1 recipe.failNote is the TR read 100 byte, EN and TR (sha pinned)', () => {
    for (const lang of ['en', 'tr'] as const) {
      expect(cat(lang, 'forge')['recipe.failNote'], lang).toBe(FAIL[lang])
      expect(sha12(cat(lang, 'forge')['recipe.failNote'] ?? ''), lang).toBe(FAIL_SHA[lang])
    }
    expect(cat('tr', 'forge')['recipe.failNote']).not.toMatch(/maliyet/u)
  })
  it.skipIf(show('package.json') == null)(`H1-2 = the Server KAYIP_BEYANI at ${S466}`, () => {
    const src = show('src/features/sk-forge/engel.rules.ts')!
    const m = src.match(/export const KAYIP_BEYANI = \{\s*en: '([^']*)',\s*tr: '([^']*)',/)
    expect(m, 'KAYIP_BEYANI').not.toBeNull()
    expect(cat('en', 'forge')['recipe.failNote']).toBe(m![1])
    expect(cat('tr', 'forge')['recipe.failNote']).toBe(m![2])
  })
})

describe('H2 · the three ⓘ lines', () => {
  it('H2-1 each web line is the TR read 100 byte, EN and TR (sha pinned)', () => {
    for (const r of INFO) for (const lang of ['en', 'tr'] as const) expect(sha12(cat(lang, 'info')[r.web] ?? ''), `${lang} ${r.web}`).toBe(r[lang])
  })
  // Web Blok 449-W: the mirror moved on to Server origin/sk 5453afec (Blok 426); it must still hold 436 (⊇ ebdff89a).
  // Web Blok 471: the mirror is Server fee80f77 (466); the lines equal the catalog there and the pin still holds 436.
  it.skipIf(show('package.json') == null)(`H2-2 = the Server catalog at ${S466}; the mirror is generated at a Server that holds ${S436}`, () => {
    for (const r of INFO) for (const lang of ['en', 'tr'] as const) expect(cat(lang, 'info')[r.web], `${lang} ${r.web}`).toBe(serverLine(lang, r.grup, r.sayfa, r.i))
    const pin = json<{ server: { commit: string } }>('src/content/info/source.json').server.commit
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', S436, pin], { stdio: 'ignore' }), `mirror ${pin.slice(0, 8)} holds ${S436}`).not.toThrow()
  })
})

describe('H3 · KARAR 131: two roles, two verbs', () => {
  const lines = (lang: 'en' | 'tr') => [cat(lang, 'forge')['recipe.failNote'] ?? '', ...INFO.map((r) => cat(lang, 'info')[r.web] ?? '')]
  it('H3-1 EN: the material is used up, the cost is spent; nothing is consumed', () => {
    for (const s of lines('en')) {
      expect(s).toMatch(/used up/)
      expect(s).toMatch(/spent/)
      expect(s).not.toMatch(/consum/i)
    }
  })
  it('H3-2 TR: malzeme tüketilir, bedel harcanır; «tükenir» yok, malzemenin yanında «maliyet» yok (KARAR 133 a)', () => {
    for (const s of lines('tr')) {
      expect(s).toMatch(/tüketil/u)
      expect(s).toMatch(/harcan/u)
      expect(s).not.toMatch(/tükenir/u)
      if (/malzeme|feda|reforge|scroll/iu.test(s)) expect(s).not.toMatch(/maliyet/u)
    }
  })
})

describe('H4 · TR (KARAR 81)', () => {
  it('H4-1 the Server twin\'s read approved each TR row: read ONAY, not in the ledger, not pending', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const [ns, k] of [['forge', 'recipe.failNote'], ...INFO.map((r) => ['info', r.web] as const)] as const) {
      expect(listedOrRead(ns, k), `${ns}:${k}`).toBe(true)
      expect(ledger[ns] ?? [], `${ns}:${k}`).not.toContain(k)
      expect(pending[ns] ?? [], `${ns}:${k}`).not.toContain(k)
    }
  })
})
