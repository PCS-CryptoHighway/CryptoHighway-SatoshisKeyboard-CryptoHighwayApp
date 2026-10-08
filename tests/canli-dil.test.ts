import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import { INFO, infoEntry, type InfoId } from '../src/content/info'
import { NAMESPACES, resources, setLang } from '../src/i18n'

// WEB CANLI DİL NÖBETİ (web canli-dil, 2026-10-07) — Reader 2026-10-06 aynen: "bu konuyu konuşmuştuk Live Data - Virtual $
// yazacaktı, bayat fiyat ne dostum simülasyondan daha iğrenç bir kelime · canlı ve gerçek dünyada olduklarını hissetmeleri
// gerekiyor · zaten gerçekte de bayat değiliz ki canlı ve virtual'ız." Plan §0.3 "Canlı dil"; Server twin
// `tests/sk/canli-dil.test.ts` (sk-canli-dil fd29bfd7, then 661cc221: KARAR 64/65, then 70f0a1b0: LAST TRADE, then 35b1ec0f: sk-k6-ek KARAR 62 multiplier glyph, then 53d59e06: sk-tr-info-rol, then 3609339f: sk-birlesim-4 (KARAR 57 KULVAR · YARATICI · yatırılan, sanal $), then f3c94050: sk-tr-kusan-yaldiz on sk-birlesim-5 (KARAR 59 a batarya · 59 h lansman · 59 b kuşan · LFK sheets), TR info names labels as the TR screen shows them), then c87231b6: sk-birlesim-6 + Blok 61 (TR launch "piyasaya sür", strike "Canlı tablo"), then 79694fd9: sk-manip-klavye Blok 73 (KARAR 75 b, manip.position), then 75524aee: sk-tr-info-3 Blok 101 (TP/SL, yatırılan, pazar).
//
// Everything the web can draw is read, with NO exception list: every catalog string in EN and TR after the wording table
// (the mirrored info sheets included), every info sheet field as drawn, every string literal / template text / JSX text in
// `src` and `@ch/sk-core` (the presenter tool and the SIM_CROWD-gated generators included: a gate is not a reason to keep
// the word), and the page's own <title> and meta description. A file is parsed, never grepped: a source file with a
// control character in a regex reads as binary to grep (chat.ts did, and hid "the sim market").
//
// Kept on purpose, because they are not these words: "replayed from your inputs" (the server checks a run by replaying
// it; not a price), "Breakout: real or fake?" (a market term, K6 `term`), "fake accounts" (a threat). The pattern below
// only catches the live-language words.

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(ROOT, '..', 'Server')
const SERVER_SHA = '67f42daf' // 75524aee until Blok 112; Server 105 sk-keys-hane (⊇ 104 ⊇ 101)

// Turkish capitals are written out: JS /i does not fold "İ" to "i" (the Server measured "SİMÜLE" slipping past /simüle/i).
// Word edges by letter, not \b: Turkish "İsim" (name) is not "sim".
export const CANLI_DIL_YASAK =
  /simulat|simülasyon|simulasyon|simüle|SİMÜLE|(?<!\p{L})simule|SİMÜL|SIMÜL|(?<!\p{L})(?:demo|demos|DEMO|sim|SIM|stale|STALE)(?!\p{L})|bayat|BAYAT|replayed price|tekrar oynatılmış/iu
// "never a simulated price" kind of sentence: it makes the player read the word anyway.
const INKAR = /never (?:a |an )?(?:simulat|stale|replayed|demo)|asla (?:simüle|bayat|tekrar oynatılmış|demo)|not (?:a )?simulat|simüle değil|bayat değil/iu

type Hit = [string, string]
const LANGS = ['en', 'tr'] as const

function catalogStrings(): Hit[] {
  const out: Hit[] = []
  for (const lang of LANGS) for (const ns of NAMESPACES) for (const [k, v] of Object.entries(resources[lang][ns] ?? {})) out.push([`${lang} ${ns}:${k}`, v])
  return out
}

function drawnInfo(): Hit[] {
  const out: Hit[] = []
  for (const lang of LANGS) {
    setLang(lang)
    for (const id of Object.keys(INFO) as InfoId[]) {
      const e = infoEntry(id)
      for (const f of [e.title, e.what, ...e.how, e.inGame, ...(e.tradeoffs ?? [])]) out.push([`${lang} info ${id}`, f])
    }
  }
  setLang('en')
  return out
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return files(p)
    return /\.tsx?$/.test(name) ? [p] : []
  })
}

// Every literal, template piece and JSX text. A single token with a dot, colon, slash, underscore or dash and no space is
// an identifier (an i18n key like `realTx.wallet.simulating`, a storage key, a module path), never a word on screen.
const identifierLike = (s: string) => !/\s/.test(s) && /[.:/_-]/.test(s)
function sourceStrings(): Hit[] {
  const out: Hit[] = []
  for (const file of ['src', 'packages/sk-core/src'].flatMap((d) => files(join(ROOT, d)))) {
    const raw = readFileSync(file, 'utf8')
    const sf = ts.createSourceFile(file, raw, ts.ScriptTarget.ES2022, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const visit = (n: ts.Node) => {
      if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) {
        if (!identifierLike(n.text)) out.push([`${file.slice(ROOT.length + 1)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`, n.text])
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  return out
}

function pageHead(): Hit[] {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8')
  const out: Hit[] = []
  for (const m of html.matchAll(/<title>([^<]*)<\/title>|<meta\s+[^>]*content="([^"]*)"/g)) out.push(['index.html', m[1] ?? m[2]!])
  return out
}

const CATALOG = catalogStrings()
const INFO_DRAWN = drawnInfo()
const SOURCE = sourceStrings()
const HEAD = pageHead()
const EVERYTHING = [...CATALOG, ...INFO_DRAWN, ...SOURCE, ...HEAD]
const hits = (rows: Hit[], re: RegExp) => rows.filter(([, s]) => re.test(s)).map(([w, s]) => `${w} → ${s.replace(/\s+/g, ' ').trim().slice(0, 120)}`)

describe('web canlı dil — no simulated / simülasyon / simüle / demo / sim / stale / bayat, anywhere the web can draw', () => {
  it('catalog strings, EN and TR (the mirrored info catalog included), after the wording table', () => {
    expect(CATALOG.length).toBeGreaterThan(4000)
    expect(hits(CATALOG, CANLI_DIL_YASAK)).toEqual([])
  })

  it('info sheets as drawn, every field, EN and TR', () => {
    expect(INFO_DRAWN.length).toBeGreaterThan(2000)
    expect(hits(INFO_DRAWN, CANLI_DIL_YASAK)).toEqual([])
  })

  it('every string written in src and @ch/sk-core — presenter and SIM_CROWD-gated generators included, no exception list', () => {
    expect(SOURCE.length).toBeGreaterThan(5000)
    expect(hits(SOURCE, CANLI_DIL_YASAK)).toEqual([])
  }, 60_000)

  it('the page head (title, meta description)', () => {
    expect(HEAD.length).toBeGreaterThan(1)
    expect(hits(HEAD, CANLI_DIL_YASAK)).toEqual([])
    expect(hits(HEAD, /prototyp/i)).toEqual([])
  })

  it('no "never a simulated price" sentence (a denial still makes the player read the word)', () => {
    expect(hits(EVERYTHING, INKAR)).toEqual([])
  })

  it('self-test: the pattern catches each word in both languages and leaves the near misses alone', () => {
    for (const s of ['Simulated prices', 'SIMULATED', 'Simülasyon.', 'SİMÜLE OYUN', 'simüle edilir', 'DEMO DATA', 'demo match', 'SIM', 'the sim market', 'stale price', 'STALE', 'bayat fiyat', 'BAYAT', 'never a replayed price', 'tekrar oynatılmış fiyat'])
      expect(CANLI_DIL_YASAK.test(s), s).toBe(true)
    for (const s of ['İsim', 'isim', 'simple', 'similar', 'Simit', 'demolish', 'replayed from your inputs', 'Breakout: real or fake?', 'Live Data · Virtual $', 'IN-GAME', 'OYUN İÇİ', 'sKEYS'])
      expect(CANLI_DIL_YASAK.test(s), s).toBe(false)
    expect(INKAR.test('OFFLINE — never a simulated or replayed price.')).toBe(true)
    expect(INKAR.test('asla simüle ya da tekrar oynatılmış fiyat göstermez')).toBe(true)
    expect(INKAR.test('OFFLINE until the live price returns.')).toBe(false)
  })
})

// ═══ ROLE RULE: one form for "Live Data · Virtual $", the slogan, IN-GAME (plan §0.3 · Server rol kuralı) ═══
const SLOGAN = { en: 'Live Data · Virtual Money · Real Discipline', tr: 'Canlı Veri · Sanal Para · Gerçek Disiplin' }
const SLOGAN_PARCASI = /real discipline|gerçek disiplin|virtual money ·|sanal para ·/i
const CIP = /live data · virtual \$|canl[ıiIİ] ver[iİI] · sanal \$/giu
const CIP_IZINLI = new Set(['Live Data · Virtual $', 'LIVE DATA · VIRTUAL $', 'Canlı veri · Sanal $', 'CANLI VERİ · SANAL $'])

describe('web canlı dil — role rule: one chip form, the canonical slogan, IN-GAME / OYUN İÇİ', () => {
  it('"Live Data · Virtual $" / "Canlı veri · Sanal $" in one form (the capitals chip form aside) — everywhere', () => {
    const bad: string[] = []
    for (const [w, s] of EVERYTHING) for (const m of s.matchAll(CIP)) if (!CIP_IZINLI.has(m[0])) bad.push(`${w} → ${m[0]}`)
    expect(bad).toEqual([])
  })

  it('the top-bar chip and the landing strip say it (no LIVE badge beside the chip, so LIVE DATA comes first)', () => {
    expect(resources.en.appbar!['badge.virtual']).toBe('LIVE DATA · VIRTUAL $')
    expect(resources.tr.appbar!['badge.virtual']).toBe('CANLI VERİ · SANAL $')
    expect(resources.en.landing!.strip).toContain('Live Data · Virtual $')
    expect(resources.tr.landing!.strip).toContain('Canlı veri · Sanal $')
    expect(resources.en.info!['landing.prototype.title']).toBe('Live Data · Virtual $')
    expect(resources.tr.info!['landing.prototype.title']).toBe('Canlı veri · Sanal $')
    // The chip's dot is drawn, not written (no literal string), and sits right before the chip text.
    expect(readFileSync(join(ROOT, 'src/components/layout/AppBar.tsx'), 'utf8')).toMatch(/<span aria-hidden className="[^"]*rounded-full bg-current" \/> \{t\('appbar:badge\.virtual'\)\}/)
  })

  it('a string with a slogan part carries the canonical slogan, word for word (EN + TR)', () => {
    expect(EVERYTHING.filter(([, s]) => SLOGAN_PARCASI.test(s) && !s.includes(SLOGAN.en) && !s.includes(SLOGAN.tr)).map(([w, s]) => `${w} → ${s}`)).toEqual([])
  })

  it('Turkish never shows IN-GAME where the English says it: the Turkish is OYUN İÇİ (or the key waits, in English)', () => {
    const bad: string[] = []
    for (const ns of NAMESPACES) {
      for (const [k, en] of Object.entries(resources.en[ns] ?? {})) {
        const tr = resources.tr[ns]?.[k]
        if (tr === undefined || !/\bIN-GAME\b/.test(en)) continue
        if (/\bIN-GAME\b/.test(tr) || !/OYUN İÇİ/.test(tr)) bad.push(`${ns}:${k} → ${tr}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('KARAR 60: the Daily Streak role is "Daily Streak" in Turkish too — "Günlük Seri" 0, and an EN streak line is not "seri" in TR', () => {
    const bad: string[] = []
    for (const ns of NAMESPACES) {
      for (const [k, en] of Object.entries(resources.en[ns] ?? {})) {
        const tr = resources.tr[ns]?.[k]
        if (tr === undefined) continue
        const role = /streak/i.test(en) && !/round streak/i.test(en) && /(?<!\p{L})seri(?!\s*numara)/iu.test(tr)
        if (/günlük seri/i.test(tr) || /GÜNLÜK SERİ/.test(tr) || role) bad.push(`${ns}:${k} → ${tr}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('KARAR 64: the CH 1.3 "seri" that counts the Daily Streak is Streak in Turkish (purse, shield, board, longest); a chain of runs stays "seri"', () => {
    const SERI_ROLU = /seri kesesi|seri kalkanı|seri tahtası|seri tablosu|en uzun seri|serin birden|bir seri kırıl|kırılan bir seri/iu
    expect(CATALOG.filter(([w, s]) => w.startsWith('tr ') && SERI_ROLU.test(s)).map(([w, s]) => `${w} → ${s}`)).toEqual([])
    const bad: string[] = []
    for (const ns of NAMESPACES) {
      for (const [k, en] of Object.entries(resources.en[ns] ?? {})) {
        const tr = resources.tr[ns]?.[k]
        if (tr !== undefined && /streak (?:purse|shield|board)|longest streak/i.test(en) && !/Streak/.test(tr)) bad.push(`${ns}:${k} → ${tr}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('KARAR 65: the day\'s one LFA target is Daily Operation / DAILY OP (TR Günlük Operasyon / GÜNLÜK OP); the quest strip is DAILY QUESTS / GÜNLÜK GÖREVLER', () => {
    // EN: Daily Challenge and Daily Ops are gone. TR: "Günlük Görev" (singular) and "Günlük Meydan" are gone; GÜNLÜK GÖREVLER stays (quests).
    const enBad = CATALOG.filter(([w, s]) => w.startsWith('en ') && /daily challenge|daily ops\b/i.test(s))
    const trBad = CATALOG.filter(([w, s]) => w.startsWith('tr ') && (/günlük görev(?!ler)|günlük meydan/iu.test(s) || /GÜNLÜK GÖREV(?!LER)/u.test(s)))
    const srcBad = SOURCE.filter(([, s]) => /daily challenge|daily ops\b|günlük görev(?!ler)|günlük meydan/iu.test(s))
    expect([...enBad, ...trBad, ...srcBad].map(([w, s]) => `${w} → ${s.slice(0, 120)}`)).toEqual([])
    const bad: string[] = []
    for (const ns of NAMESPACES) {
      for (const [k, en] of Object.entries(resources.en[ns] ?? {})) {
        const tr = resources.tr[ns]?.[k]
        if (tr !== undefined && /daily op(?:eration)?\b/i.test(en) && !/günlük op(?:erasyon)?/iu.test(tr.replace(/GÜNLÜK OP/gu, 'günlük op'))) bad.push(`${ns}:${k} → ${tr}`)
      }
    }
    expect(bad).toEqual([])
    expect(resources.tr.info!['ch.activity.dailyop.title']).toBe('Günlük Operasyon')
  })

  it('KARAR 49: Train chips in Turkish are DERSLER / PATİKALAR — LESSONS / YOLLAR 0 in Turkish', () => {
    const bad = CATALOG.filter(([w, s]) => w.startsWith('tr ') && /\bLESSONS\b|\bYOLLAR\b/.test(s)).map(([w, s]) => `${w} → ${s}`)
    expect(bad).toEqual([])
  })
})

// The Server is the one home of these words: the web's chip and the Server's priceTag are the same text.
const hasServer = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SERVER_SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()

describe.skipIf(!hasServer)(`web canlı dil — the same words as the Server (sk-canli-dil ${SERVER_SHA})`, () => {
  const disclaimer = hasServer ? execFileSync('git', ['-C', SERVER, 'show', `${SERVER_SHA}:src/features/app/disclaimer.config.ts`], { encoding: 'utf8' }) : ''

  it('the disclaimer title and priceTag are the web strip\'s chip form, EN and TR', () => {
    expect(disclaimer.match(/title: '([^']+)'/g)).toEqual(["title: 'Live Data · Virtual $'", "title: 'Canlı veri · Sanal $'"])
    expect(disclaimer.match(/priceTag: '([^']+)'/g)).toEqual(["priceTag: 'Live Data · Virtual $'", "priceTag: 'Canlı veri · Sanal $'"])
    expect(resources.en.landing!.strip.replace(/ /g, ' ')).toContain('Live Data · Virtual $')
    expect(resources.tr.landing!.strip.replace(/ /g, ' ')).toContain('Canlı veri · Sanal $')
  })

  it('the info mirror is that Server commit (scripts/info-tr-al.ts)', async () => {
    const source = (await import('../src/content/info/source.json')).default as { server: { commit: string } }
    // The mirror may move on to a later Server commit that holds these words (Blok 119: b59befa4 ⊇ 67f42daf).
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', SERVER_SHA, source.server.commit as string])).not.toThrow()
  })
})
