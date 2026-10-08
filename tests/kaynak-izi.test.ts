import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Dialog } from 'radix-ui'
import { afterEach, describe, expect, it } from 'vitest'
import { parseSourceTrail, parseSourceTrailLive, type SourceTrailRecord } from '../src/api/sk'
import { InfoSheetBody } from '../src/components/info/InfoSheetHost'
import { TraceCode, TraceFlow } from '../src/components/kaynak-izi/TraceCode'
import { BubbleView } from '../src/components/kaynak-izi/TraceLayer'
import { traceCodes, tracePages } from '../src/components/kaynak-izi/table'
import { registerState, useTrace, type OpenTrace } from '../src/components/kaynak-izi/traceStore'
import { INFO, infoEntry, type InfoId } from '../src/content/info'
import source from '../src/content/info/source.json'
import structure from '../src/content/info/structure.json'
import trace from '../src/content/info/trace.json'
import { resources, setLang } from '../src/i18n'
import { useServer } from '../src/store/server'

// KAYNAK IZI on the web (DERSLER KARAR 13, plan §0.3) and the info sheet's builder-note rule ("no builder note on a
// player screen"): the sheet draws what iOS SKBilgiSayfasi draws, and nothing about the build itself.

const LANGS = ['en', 'tr'] as const
const SERVER_INFO = join(resolve(process.env.SK_SERVER_DIR ?? '../Server'), 'src/content/sk/info')
// CI'da kardeş Server deposu yok → ⚪ ölçülemedi (atlanır); Server kökü VARSA katalog eksikliği kırmızıdır.
const SERVER_ROOT_PRESENT = existsSync(join(resolve(process.env.SK_SERVER_DIR ?? '../Server'), 'src/content/sk'))

const unescape = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')

const sheetText = (id: InfoId) =>
  unescape(renderToStaticMarkup(createElement(Dialog.Root, { open: true }, createElement(InfoSheetBody, { id, entry: infoEntry(id), values: [], onDone: () => {} }))))

// The server's builder notes, read from the server catalog itself (the web mirrors none of them).
function serverNotes(): Map<string, string[]> {
  const notes = new Map<string, string[]>()
  for (const file of readdirSync(SERVER_INFO).filter((f) => f.endsWith('.icerik.json'))) {
    const group = JSON.parse(readFileSync(join(SERVER_INFO, file), 'utf8')) as { sayfalar: Record<string, { urun?: string; kararRef?: string }> }
    for (const [id, page] of Object.entries(group.sayfalar)) {
      // A very short note could match ordinary prose; the 400 notes on the server hold one such.
      notes.set(id, [page.urun, page.kararRef].filter((n): n is string => typeof n === 'string' && n.length >= 12))
    }
  }
  return notes
}

// Product source with comments removed: what the code does, not what it says about itself.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.tsx?$/.test(name) ? [path] : []
  })
}
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
const SOURCES = sourceFiles('src').map((file) => ({ file, text: withoutComments(readFileSync(file, 'utf8')) }))

describe('info sheet: no builder note reaches the player (plan §0.3, W-izi)', () => {
  it.skipIf(!SERVER_ROOT_PRESENT)('the drawn sheet, every page in EN and TR, holds no product line, no decision line and no chain badge', () => {
    expect(existsSync(SERVER_INFO), `server catalog not found at ${SERVER_INFO}: not measured`).toBe(true)
    const notes = serverNotes()
    expect([...notes.values()].flat().length).toBeGreaterThan(300)
    const found: string[] = []
    for (const lang of LANGS) {
      setLang(lang)
      for (const id of Object.keys(INFO) as InfoId[]) {
        const text = sheetText(id)
        for (const note of notes.get(id) ?? []) if (text.includes(note)) found.push(`${lang} ${id} → ${note.slice(0, 60)}`)
        for (const m of text.match(/Decision ref|Design doc|ON-CHAIN · SOLANA|ON-CHAIN AND OFF-CHAIN|\bOFF-CHAIN\b|Pro world|satoshiskeyboard\.app/g) ?? []) found.push(`${lang} ${id} → ${m}`)
      }
    }
    setLang('en')
    expect(found).toEqual([])
  })

  it('the catalog carries no builder note, and no product code reads one', () => {
    for (const lang of LANGS) {
      for (const key of Object.keys(resources[lang].info!)) {
        expect(key, `${lang} info:${key}`).not.toMatch(/\.connects\.product$|^sheet\.(decision|chain|product|connects|here)\b/)
      }
    }
    for (const shape of Object.values(structure)) expect(Object.keys(shape)).toEqual(['group'])
    const readers = SOURCES.filter(({ text }) => /\bdecisionRef\b|connects\.product|\bkararRef\b|\burunKarari\b|\bzincir\b|sheet\.(decision|chain|product)/.test(text)).map((x) => x.file)
    expect(readers).toEqual([])
  })

  it('the sheet draws the iOS sections in the iOS order, labels from the server catalog', () => {
    setLang('en')
    const en = sheetText('terminal.costs')
    const order = ['How it works', 'In this game', 'SOURCE TRACE', 'Done'].map((s) => en.indexOf(s))
    expect(order.every((i) => i >= 0), order.join(',')).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
    setLang('tr')
    const tr = sheetText('terminal.costs')
    for (const label of ['NASIL ÇALIŞIR', 'BU OYUNDA', 'KAYNAK İZİ', 'TAMAM']) expect(tr).toContain(label)
    setLang('en')
  })
})

describe('KAYNAK IZI: the info sheet SOURCE TRACE section', () => {
  it('the table is the server register’s, every page real, every code in the register', () => {
    const pages = Object.keys(trace.pages)
    const links = Object.values(trace.pages).flat()
    expect(pages.length).toBe(source.trace.pages)
    expect(links.length).toBe(source.trace.links)
    // The same table iOS generates from the same register (SKKaynakIziSayfalari: 73 pages, 124 links at Server 24b2d3c7).
    expect(pages.length).toBeGreaterThanOrEqual(73)
    for (const page of pages) expect(Object.keys(INFO), page).toContain(page)
    const codes = new Set(trace.codes)
    expect(codes.size).toBe(trace.codes.length)
    for (const code of trace.codes) expect(code).toMatch(/^[0-9A-Z]{8}$/)
    for (const code of links) expect(codes.has(code), code).toBe(true)
  })

  it('a sheet with codes draws them all; a sheet without draws no section', () => {
    setLang('en')
    const text = sheetText('terminal.costs')
    expect(traceCodes('terminal.costs').length).toBe(7)
    for (const code of traceCodes('terminal.costs')) expect(text).toContain(code)
    expect(traceCodes('btcfall.page')).toEqual([])
    expect(sheetText('btcfall.page')).not.toContain('SOURCE TRACE')
  })

  it('the bubble’s HOW IT WORKS links are the sheets that carry the code', () => {
    expect(tracePages('FKEZ4MKK')).toEqual(['landing.prototype', 'lfa.focus', 'terminal.feed', 'terminal.side'])
    for (const page of tracePages('UCFVRK48')) expect(traceCodes(page)).toContain('UCFVRK48')
  })

  it('a code in a flow keeps its 44 px touch area to its own row; beside a value it spills without moving the line', () => {
    // Measured in the browser (karne/web/w6-iz): with the spill inside a wrapping flow, a tap on the first row opened
    // the code below it, whose touch area lay over the first row.
    const flow = renderToStaticMarkup(createElement(TraceFlow, { codes: ['FKEZ4MKK', 'SZHA8KGQ'] }))
    expect(flow.match(/data-trace-code=/g)?.length).toBe(2)
    expect(flow).toContain('min-h-[44px]')
    expect(flow).not.toContain('-my-[14px]')
    const single = renderToStaticMarkup(createElement(TraceCode, { code: 'FKEZ4MKK' }))
    expect(single).toContain('-my-[14px]')
    expect(single).toContain('py-[14px]')
  })

  it('every code drawn on a screen is in the register', () => {
    const codes = new Set(trace.codes)
    const drawn = SOURCES.flatMap(({ file, text }) => [...text.matchAll(/<TraceCode\s+code="([^"]+)"/g)].map((m) => [file, m[1]!] as const))
    expect(drawn.length).toBeGreaterThan(0)
    for (const [file, code] of drawn) expect(codes.has(code), `${file}: ${code}`).toBe(true)
  })
})

describe('KAYNAK IZI: the two-tap bubble (iOS SKIzBalonu)', () => {
  const recorded = JSON.parse(readFileSync('tests/fixtures/sk-api/sk-kaynak-izi.json', 'utf8')) as { body: unknown }
  const register = parseSourceTrail(recorded.body)!
  const byCode = Object.fromEntries(register.kayitlar.map((k) => [k.kod, k])) as Record<string, SourceTrailRecord>
  const at = (code: string, step: 1 | 2, page: string | null = null): OpenTrace => ({ code, anchor: `a-${code}`, scene: 'root', page, step })
  // The bubble as drawn for the stores' current state (the hook wrapper, BubbleBody, only reads them).
  const bubble = (open: OpenTrace) => {
    const trail = useServer.getState().trail
    const { ask, live } = useTrace.getState()
    const view = createElement(BubbleView, { open, state: registerState(trail, ask), record: trail?.[open.code] ?? null, live: live[open.code] })
    return unescape(renderToStaticMarkup(view as ReactElement))
  }

  afterEach(() => {
    useTrace.setState({ open: null, ask: 'idle', live: {} })
    useServer.setState({ trail: null })
    setLang('en')
  })

  it('tap 1 opens, tap 2 grows, tap 3 closes; another code starts at 1; closing forgets the live reading', () => {
    useServer.setState({ trail: byCode })
    const t = useTrace.getState()
    t.tap({ code: 'AT5HM347', anchor: 'x', scene: 'root', page: null })
    expect(useTrace.getState().open?.step).toBe(1)
    useTrace.getState().tap({ code: 'AT5HM347', anchor: 'x', scene: 'root', page: null })
    expect(useTrace.getState().open?.step).toBe(2)
    useTrace.setState({ live: { AT5HM347: { state: 'offline' } } })
    useTrace.getState().tap({ code: 'AT5HM347', anchor: 'x', scene: 'root', page: null })
    expect(useTrace.getState().open).toBeNull()
    expect(useTrace.getState().live).toEqual({})
    useTrace.getState().tap({ code: 'AT5HM347', anchor: 'x', scene: 'root', page: null })
    useTrace.getState().tap({ code: 'ATGXFPPC', anchor: 'y', scene: 'root', page: null })
    expect(useTrace.getState().open).toMatchObject({ code: 'ATGXFPPC', step: 1 })
  })

  it('step 1: the short line and the promise, only while the register is here', () => {
    useServer.setState({ trail: byCode })
    const text = bubble(at('AT5HM347', 1))
    expect(text).toContain(byCode.AT5HM347!.balon.kisa.en)
    expect(text).toContain('TAP AGAIN: SOURCE TRACE')
    expect(text).not.toContain('STATUS')
  })

  it('step 2: status, both numbers of a mismatch, source, document, measurement, trace code', () => {
    useServer.setState({ trail: byCode })
    const r = byCode.AT5HM347!
    const text = bubble(at('AT5HM347', 2))
    for (const s of ['STATUS', 'MISMATCH', r.balon.oyunda!.en, r.balon.gercekte!.en, 'SOURCE', r.balon.kaynak!.en, 'DOCUMENT', 'MEASURED', r.olcum!.saat_utc, 'TRACE CODE']) expect(text).toContain(s)
    expect(text).toContain(new URL(r.belge!.url).host)
    expect(text).not.toContain('TAP AGAIN')
  })

  it('Turkish reads the record’s Turkish and the server’s Turkish labels', () => {
    useServer.setState({ trail: byCode })
    setLang('tr')
    const text = bubble(at('AT5HM347', 2))
    expect(text).toContain(byCode.AT5HM347!.balon.kisa.tr)
    for (const s of ['DURUM', 'UYUŞMUYOR', 'KAYNAK', 'İZ KODU']) expect(text).toContain(s)
  })

  it('no register: CONNECTING, then OFFLINE with an honest line and no promise; an unknown code is said so', () => {
    expect(bubble(at('AT5HM347', 1))).toContain('CONNECTING')
    useTrace.setState({ ask: 'offline' })
    const offline = bubble(at('AT5HM347', 1))
    expect(offline).toContain('OFFLINE · SOURCE TRACE WHEN CONNECTED')
    expect(offline).not.toContain('TAP AGAIN')
    useServer.setState({ trail: byCode })
    expect(bubble(at('ZZZZZZZZ', 1))).toContain('NOT IN THE REGISTER')
  })

  it('reads the server’s full player record: a real-world counterpart and a document with no date', () => {
    const body = {
      surum: 2,
      kayitlar: [
        {
          kod: 'KLEDXMQ0',
          kategori: 'k',
          durum: 'READER_KARARI',
          balon: { kisa: { en: 'a', tr: 'b' }, kaynak: { en: 'c', tr: 'd' }, oyunda: null, gercekte: null },
          belge: { url: 'https://example.org/x', erisim_tarihi: null },
          olcum: null,
          gercek_karsilik: { url: null, erisim_tarihi: '2026-09-25', metin: { en: 'e', tr: 'f' } },
          canli: false,
        },
      ],
    }
    const r = parseSourceTrail(body)!.kayitlar[0]!
    expect(r.belge).toEqual({ url: 'https://example.org/x', erisim_tarihi: null })
    expect(r.gercek_karsilik).toEqual({ url: null, erisim_tarihi: '2026-09-25', metin: { en: 'e', tr: 'f' } })
    expect(parseSourceTrailLive({ kod: 'X', saat_utc: '2026-10-02 00:00:00', sonuc: { en: 'a', tr: 'b' }, kayitla_ayni: true })?.kayitla_ayni).toBe(true)
    expect(parseSourceTrailLive({ durum: 'OFFLINE' })).toBeNull()
  })
})

describe('BTC Fall info sheets (Server home, W-izi)', () => {
  it('all five sheets open from the BTC Fall screen; their Turkish arrived with the mirror (fd29bfd7)', () => {
    const text = readFileSync('src/games/btcfall/BtcFall.tsx', 'utf8')
    const used = new Set([...text.matchAll(/<Info\s+id="(btcfall\.[^"]+)"/g)].map((m) => m[1]))
    const pages = Object.keys(INFO).filter((id) => id.startsWith('btcfall.'))
    expect(pages.length).toBe(5)
    expect([...used].sort()).toEqual(pages.sort())
    // Until web canli-dil the group waited for Turkish (fell back to English, counted); the Server approved it.
    expect(source.trWaitingGroups).not.toContain('btcfall')
    for (const id of pages) expect(resources.tr.info, id).toHaveProperty([`${id}.title`])
  })
})
