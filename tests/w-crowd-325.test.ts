// Web Blok 325 (orkestra 571a6c0f; onay 29 E-2 + the ⓘ `ch.item.offers.how.1` role words, DERSLER KARAR 104 b).
//   (a) `crowdCount()` is always null in the product build, so `strike:result.ranking` is never drawn. Measured:
//       K1 the ranking's real source is the strike result's own `field` (Server strike.service.ts `sonucGovdesi`: every
//          SETTLED answer carries it, computed in the same request) — Server origin/sk 02904ccb and 313 7e0b755d alike;
//       K2 `crowdCount()` is the WS `onlineCount` frame (`presence`), which the Server does send — the number connected,
//          not a ranking on its way; the build switch VITE_SK_CROWD is set by no deploy script.
//       So the online count no longer chooses the line (tests/crowd-strike-325.test.ts, product project). "Ranking you…"
//       is drawn only while a field is really on its way to that strike (`fieldPending`): J1 the presenter jump's
//       generator branch (this "rules" project) sets it until its field lands, and a build sets it nowhere.
//       S1 StrikeStage reads no crowd count; the two lines and their placeholder stay (nothing removed).
//   (b) KARAR 104 (b): the item bid role says «teklif» (TEKLİF VER), the order-book side says «Alış / Satış» — two roles,
//       two words. "alış teklifi" fuses them. Every web TR line that says it, measured with Python-equivalent Unicode
//       matching (`git grep -i` does not fold Turkish letters): the ⓘ ch.item.offers `what` + `how.1` (the Server's
//       text, mirrored) and transparency `today.queue` (the web's own, the company's buy order on the book).
//       B1 the new TR lines; EN unchanged (the EN has one word per role: "bid" = the item bid, "buy order" = the book).
//       B2 the ⓘ change is a web override (web-overrides.json) with TR state `onaysiz` (KARAR 81: written, shown, listed
//          unapproved); its other TR lines equal the Server's approved TR byte for byte; EN equals the Server's EN.
//       B3 the ledger lists exactly the changed TR keys (info: what, how.1 · transparency: today.queue).
//       B4 scripts/info-tr-al.ts: an `onaysiz` override's TR is shown (not pending); a changed TR line missing from the
//          ledger, or a ledger row no override changes, writes nothing (exit 1).
//       Self-closing: when the Server's ch.icerik.tr.json says the same (Server ⓘ slice), B2 asks the override away.
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { BLOK_325_ROWS, LATER_ROWS } from './helpers/tr-onay'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const PRESENT = serverPresent(SERVER)
const SK = '02904ccb' // Server origin/sk, the commit the ⓘ mirror holds (src/content/info/source.json)
const KUNYE_313 = '7e0b755d' // Server-kunye-ucu-313
const show = (sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', SERVER, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const has = (sha: string) => show(sha, 'package.json') != null

// ── (a) ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('Blok 325 (a) · the ranking line follows the strike’s own field, not the online count', () => {
  for (const sha of [SK, KUNYE_313]) {
    it.skipIf(!PRESENT || !has(sha))(`K1 Server ${sha}: every SETTLED result carries its field, in the same answer`, () => {
      const service = show(sha, 'src/features/sk-onboarding/strike.service.ts')!
      expect(service).toMatch(/field: \(Alan & \{ playersLive: number \| null \}\) \| null;/)
      expect(service).toMatch(/field: settled\s*\n\s*\? \{ \.\.\.\(await alanOlc\(s\.userId, s\.pnlPct as number, s\.closedAt as Date\)\), playersLive: await canliOyuncuSayisi\(\) \}\s*\n\s*: null,/)
      // `alanOlc` always answers an Alan (strike.rules strikeAlani returns one, never null).
      expect(show(sha, 'src/features/sk-onboarding/strike.rules.ts')!).toMatch(/export function strikeAlani\([^)]*\): Alan \{/)
    })
    it.skipIf(!PRESENT || !has(sha))(`K2 Server ${sha}: the online count is the WS onlineCount frame to presence subscribers`, () => {
      const ws = show(sha, 'src/sockets/wssOnline.ts')!
      expect(ws).toContain("{ type: 'onlineCount', payload: { count: clients.size } }")
      expect(ws).toMatch(/subscriptions!\.has\('presence'\)/)
    })
  }

  it('K2 the web reads that frame only behind VITE_SK_CROWD=server, which no deploy script sets', () => {
    expect(read('src/api/config.ts')).toContain("export const CROWD_SERVER: boolean = import.meta.env?.VITE_SK_CROWD === 'server'")
    expect(read('src/store/crowd.ts')).toContain("onFrame('onlineCount', (payload) => useCrowd.setState({ online: parseOnlineCount(payload) }))")
    for (const f of readdirSync(join(ROOT, 'scripts'))) if (/\.(sh|mjs|ts)$/.test(f)) expect(read(`scripts/${f}`), f).not.toMatch(/VITE_SK_CROWD\s*=/)
  })

  it('S1 StrikeStage reads no crowd count; both lines stay, with their placeholder', () => {
    const stage = read('src/screens/onboarding/StrikeStage.tsx')
    expect(stage).not.toMatch(/crowdCount|useCrowdCount|store\/crowd/)
    expect(stage).toMatch(/fieldPending === outcome\.strikeId \? t\('strike:result\.ranking', \{ h: STRIKE_WINDOW_HOURS \}\) : t\('strike:result\.noField', \{ h: STRIKE_WINDOW_HOURS \}\)/)
    for (const lang of ['en', 'tr'] as const) for (const k of ['result.ranking', 'result.noField']) expect(cat(lang, 'strike')[k], `${lang} ${k}`).toContain('{{h}}')
  })

  it('J1 the presenter jump’s generator branch: the field is pending for that strike until it lands', async () => {
    const { useOnboarding } = await import('../src/screens/onboarding/onboarding')
    const { jumpToBeat } = await import('../src/screens/onboarding/jump')
    const { usePrices } = await import('../src/store/prices')
    const { clock } = await import('../src/core/clock')
    const { SIM_CROWD } = await import('@ch/sk-core/rules/crowd')
    expect(SIM_CROWD).toBe(true)
    usePrices.setState({ quotes: { BTCUSDT: { price: 62000, prev: 61990, ts: clock.now(), status: 'live' } as never } })
    expect(jumpToBeat('strike-result')).toBe(true)
    const o = useOnboarding.getState()
    expect(o.outcome?.field).toBeNull()
    expect(o.fieldPending).toBe(o.outcome!.strikeId)
    await new Promise((r) => setTimeout(r, 0))
    expect(useOnboarding.getState().fieldPending).toBeNull()
    expect(useOnboarding.getState().outcome?.field).not.toBeNull()
    useOnboarding.getState().reset()
    expect(useOnboarding.getState().fieldPending).toBeNull()
  })
})

// ── (b) ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const NEW_TR: Record<string, string> = {
  'info:ch.item.offers.what': 'İlanlar, teklifler, takas ve oyunun kendi dükkânı bir arada.',
  'info:ch.item.offers.how.1':
    'Teklif, defterde senin fiyatında bir alış emridir; kendi ilanına teklif veremezsin. Tasarım, henüz oyunda değil: bir ilan üzerinden sana gönderilen teklifler.',
  'transparency:today.queue': "Oyuncuların 1,00'dan satış emirleri şirketin alış emrini veriliş sırasıyla doldurur. Şirket de aynı sırada bekler.",
}
const EN: Record<string, string> = {
  'info:ch.item.offers.what': "Where listings, bids, barter and the game's own shop meet.",
  'info:ch.item.offers.how.1': "A bid is a buy order on the book at your price; you can't bid on your own listing. Design, not in the game yet: offers sent to you on a listing.",
  'transparency:today.queue': 'Players’ sell orders at 1.00 fill the company’s bid in the order they were placed. The company waits in the same queue.',
}
const value = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return cat(lang, ns)[k]
}
// "alış teklif…" in any case, Turkish-aware (the folding git grep -i cannot do on this Mac).
const FUSED = /al[ıi]ş\s+teklif/u

type Override = Record<string, unknown> & { tr?: Record<string, unknown> & { durum: string } }
const overrides = () => json<{ pages: Record<string, Override> }>('src/content/info/web-overrides.json').pages

describe('Blok 325 (b) · one role, one word: the item bid «teklif», the book side «alış» (KARAR 104 b)', () => {
  it('B1 the three TR lines say one role each; the EN is unchanged', () => {
    for (const [id, text] of Object.entries(NEW_TR)) {
      expect(value('tr', id), id).toBe(text)
      expect(value('en', id), id).toBe(EN[id])
    }
  })

  it('B1 no web TR line fuses the two roles ("alış teklifi"), Turkish-aware', () => {
    const hits: string[] = []
    for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json'))) {
      for (const [k, v] of Object.entries(json<Record<string, string>>(`src/i18n/tr/${f}`))) if (FUSED.test(v.toLocaleLowerCase('tr'))) hits.push(`${f} ${k}`)
    }
    for (const [id, ov] of Object.entries(overrides())) if (FUSED.test(JSON.stringify(ov.tr ?? {}).toLocaleLowerCase('tr'))) hits.push(`override ${id}`)
    expect(hits).toEqual([])
  })

  it('B2 the ⓘ lines are a web override, TR state onaysiz (KARAR 81): never self-approved, never hidden', () => {
    const ov = overrides()['ch.item.offers']
    expect(ov).toBeDefined()
    expect(ov!.tr?.durum).toBe('onaysiz')
    expect(Object.keys(ov!).sort()).toEqual(['how', 'tr', 'what'])
    expect((ov!.tr!.how as string[])[1]).toBe(NEW_TR['info:ch.item.offers.how.1'])
    expect(ov!.tr!.what).toBe(NEW_TR['info:ch.item.offers.what'])
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json').info ?? []
    for (const k of ['what', 'how.0', 'how.1', 'how.2', 'how.3', 'how.4']) expect(pending, k).not.toContain(`ch.item.offers.${k}`)
  })

  it.skipIf(!PRESENT || !has(SK))(`B2 the override changes nothing else: EN = Server ${SK} EN, the other TR lines = its approved TR`, () => {
    const ov = overrides()['ch.item.offers']!
    const enPage = (JSON.parse(show(SK, 'src/content/sk/info/ch.icerik.json')!) as { sayfalar: Record<string, { nedir: string; nasil: string[] }> }).sayfalar['ch.item.offers']!
    const trFile = JSON.parse(show(SK, 'src/content/sk/info-tr/ch.icerik.tr.json')!) as { durum: string; sayfalar: Record<string, { nedir: string; nasil: string[] }> }
    expect(trFile.durum).toBe('onayli')
    const trPage = trFile.sayfalar['ch.item.offers']!
    expect(ov.what).toBe(enPage.nedir)
    expect(ov.how).toEqual(enPage.nasil)
    const trHow = ov.tr!.how as string[]
    expect(trHow).toHaveLength(trPage.nasil.length)
    trHow.forEach((line, i) => (i === 1 ? expect(line).not.toBe(trPage.nasil[i]) : expect(line, `how.${i}`).toBe(trPage.nasil[i])))
    expect(ov.tr!.what).not.toBe(trPage.nedir)
    // Self-closing: once the Server says the same, the web override has nothing left to say.
    expect(trPage.nasil[1]).not.toBe(trHow[1])
  })

  it('B3 the ledger lists exactly the changed TR keys, named in LATER_ROWS', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    const rows = Object.entries(ledger).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`))
    expect([...BLOK_325_ROWS].sort()).toEqual(Object.keys(NEW_TR).sort())
    for (const id of BLOK_325_ROWS) {
      expect(rows, id).toContain(id)
      expect(LATER_ROWS, id).toContain(id)
    }
    expect(rows.filter((id) => id.startsWith('info:')).sort()).toEqual(['info:ch.item.offers.how.1', 'info:ch.item.offers.what'])
  })
})

// ── B4 · the mirror script's `onaysiz` state ───────────────────────────────────────────────────────────────────────

const TMP = mkdtempSync(join(tmpdir(), 'w-crowd-325-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))
type Run = { status: number | null; stderr: string; tr: Record<string, string>; pending: string[] }
function runIn(overrides: unknown, ledger: unknown): Run {
  rmSync(TMP, { recursive: true, force: true })
  for (const d of ['scripts', 'src/content/info', 'src/i18n/en', 'src/i18n/tr']) mkdirSync(join(TMP, d), { recursive: true })
  cpSync(join(ROOT, 'scripts/info-tr-al.ts'), join(TMP, 'scripts/info-tr-al.ts'))
  cpSync(join(ROOT, 'src/content/info/sheet-labels.json'), join(TMP, 'src/content/info/sheet-labels.json'))
  cpSync(join(ROOT, 'src/i18n/tr-pending.json'), join(TMP, 'src/i18n/tr-pending.json'))
  writeFileSync(join(TMP, 'src/content/info/web-overrides.json'), JSON.stringify(overrides, null, 2))
  writeFileSync(join(TMP, 'src/i18n/tr-onaysiz.json'), JSON.stringify(ledger, null, 2))
  const r = spawnSync(process.execPath, ['scripts/info-tr-al.ts'], { cwd: TMP, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: SK }, encoding: 'utf8' })
  const out = (p: string) => (existsSync(join(TMP, p)) ? JSON.parse(readFileSync(join(TMP, p), 'utf8')) : null)
  return { status: r.status, stderr: r.stderr, tr: out('src/i18n/tr/info.json') ?? {}, pending: out('src/i18n/tr-pending.json')?.info ?? [] }
}

describe.skipIf(!PRESENT || !has(SK))(`B4 info-tr-al: the onaysiz state (Server ${SK})`, { timeout: 60_000 }, () => {
  const real = json<{ pages: Record<string, Override> }>('src/content/info/web-overrides.json')
  const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')

  it('the repo’s own inputs: TR shown, not pending (--check clean)', () => {
    const r = runIn(real, ledger)
    expect(r.status, r.stderr).toBe(0)
    expect(r.tr['ch.item.offers.how.1']).toBe(NEW_TR['info:ch.item.offers.how.1'])
    expect(r.tr['ch.item.offers.what']).toBe(NEW_TR['info:ch.item.offers.what'])
    expect(r.pending).not.toContain('ch.item.offers.how.1')
    const c = spawnSync(process.execPath, ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: SK }, encoding: 'utf8' })
    expect(c.status, c.stderr).toBe(0)
  })

  it('a changed TR line missing from the ledger writes nothing', () => {
    const r = runIn(real, { ...ledger, info: ['ch.item.offers.what'] })
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('ch.item.offers.how.1')
  })

  it('a ledger row no onaysiz override changes writes nothing', () => {
    const r = runIn(real, { ...ledger, info: [...(ledger.info ?? []), 'ch.item.offers.how.0'] })
    expect(r.status).toBe(1)
    expect(r.stderr).toContain('ch.item.offers.how.0')
  })
})
