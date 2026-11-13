// W-17 · P17 `kabul-ret` «Accepted or rejected» plays in the browser — the web twin of iOS SKKalipKabulRet + SKP17Parcalari
// (I-P17a) + SKP17Karnesi (I-P17b; pilot P17-T110).
//   T1 the pure presenter (accept-reject/sunum.ts) answers iOS's probe `sk_p17_kabul_ret_probe.swift` case by case on iOS's OWN
//      fixture `sk_p17_t9_fikstur.json` (Server-schema answers, proven by sk_p17_sozlesme_zod.ts) EN + TR. The probe writes Swift
//      checks, not a table: they are transcribed here; the P17-SAF and P17K-SAF blocks, the probe, the fixture and the pattern
//      file are pinned by sha at the iOS ref — iOS changes a case or a rule → red, and this file is re-transcribed by hand.
//   T2 the Server (SK_SERVER_DIR): P17 is `kabul-ret` and `denetimli` (K3: not in PLAYABLE_PATTERNS); its constants; the
//      refusal and lock reasons = the Server's own lists; the iOS fixtures pass the generated readers.
//   T3 the words: every `p17.*` / shared key the view says = the iOS EN + TR byte.
//   T4 doctrine: the request bodies from one builder, no literal colour, no `* 100`, one TrainChart, the drawing's price from the
//      chart's scale only, P04's fills, the registry lines.
//   T5 drawn (server-rendered markup) EN + TR from iOS's vitrin fixture (sk_p17_vitrin_fikstur.json — the device frame's own
//      states; the karne-* scorecards are the Server's own functions): the draft card · refusal · lock · empty panel, the zone
//      rows, the focus card (waiting · scoring · none), the scorecard (open · ended · few · expired · void).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n, setLang } from '../src/i18n'
import { parseCampaign, parseLessonDetail, type Campaign, type LessonDetail } from '../src/api/train'
import { readPreview, readVisible } from '../src/api/train/kabul-ret'
import type { Player } from '../src/store/sunucu/train'
import { PLAYABLE_PATTERNS, useTrainWords } from '../src/screens/train/parts'
import { PATTERN_VIEWS } from '../src/screens/train/patterns'
import { SCORECARD_SECTIONS } from '../src/screens/train/scorecard/byPattern'
import { AcceptReject, CallFailure, DraftCard, FocusCard, PanelBody, ZoneRows, allRawZones, allZones } from '../src/screens/train/patterns/AcceptReject'
import { sentenceText } from '../src/screens/train/scorecard/TeacherLine'
import { P17Scorecard, scorecardZones } from '../src/screens/train/patterns/AcceptRejectParts'
import { FILL_DRAFT, FILL_ENDED, FILL_WATCHED } from '../src/screens/train/patterns/zones/sunum'
import * as S from '../src/screens/train/patterns/accept-reject/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// The iOS commit the web mirror was transcribed from (W-17 brief: iOS origin/sk c8a314fe).
const REF = process.env.SK_IOS_P17_REF ?? 'c8a314fe'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) - the pin cannot be measured`)
  }
}
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
afterAll(() => setLang('en'))

const PARTS = git('CryptoHighway/SK/Train/SKP17Parcalari.swift')
const KARNE = git('CryptoHighway/SK/Train/SKP17Karnesi.swift')
const KALIP = git('CryptoHighway/SK/Train/Kalip/SKKalipKabulRet.swift')
const PROBE = git('tools/numbers/sk_p17_kabul_ret_probe.swift')
const T9RAW = git('tools/numbers/sk_p17_t9_fikstur.json')
const VITRIN_RAW = git('tools/numbers/sk_p17_vitrin_fikstur.json')
type Obj = Record<string, unknown>
type Named<T> = { ad: string; yanit: T }
const T9 = JSON.parse(T9RAW) as { gorunurDurum: Named<S.Visible>[]; onizleme: Named<S.Preview>[]; turKarnesi: Named<Obj>[]; dersKarnesi: Named<Obj>[] }
const gd = (ad: string) => T9.gorunurDurum.find((x) => x.ad === ad)!.yanit
const on = (ad: string) => T9.onizleme.find((x) => x.ad === ad)!.yanit
const EN: S.Words = { lang: 'en', t: (k, v) => `${k}${v ? JSON.stringify(v) : ''}` }
const words = (l: 'en' | 'tr'): S.Words => {
  setLang(l)
  return { lang: l, t: (k, v) => i18n.t(`train:${k}`, { ...v, lng: l }) }
}

describe('T1 the pure presenter = iOS sk_p17_kabul_ret_probe (fixture sk_p17_t9_fikstur.json)', () => {
  it('pins: P17-SAF · P17K-SAF · probe · fixtures · the pattern file at the iOS ref', () => {
    const saf = /\/\/ P17-SAF:BAS\n([\s\S]*?)\/\/ P17-SAF:SON/.exec(PARTS)![1]!
    const ksaf = /\/\/ P17K-SAF:BAS\n([\s\S]*?)\/\/ P17K-SAF:SON/.exec(KARNE)![1]!
    expect({ saf: sha12(saf), ksaf: sha12(ksaf), probe: sha12(PROBE), t9: sha12(T9RAW), vitrin: sha12(VITRIN_RAW), kalip: sha12(KALIP) }).toEqual({
      saf: '51e6aef1bf71',
      ksaf: '571f3d54b614',
      probe: 'a1947ab13284',
      t9: '2de364d0ede3',
      vitrin: '35ecc9caddec',
      kalip: '52c4d7b76ff1',
    })
  })

  const w = S.zoneOf(gd('bekleme').bolgeler[0]!) // S1 wait RET, 2.01 ATR · $829.6
  const e = S.zoneOf(gd('kilitli').bolgeler[1]!) // R2 eval KABUL, closes 2, bestAtr 0.29, wick null
  const held = S.zoneOf(gd('okunmus').bolgeler[0]!) // S1 held RET right
  const broken = S.zoneOf(gd('okunmus').bolgeler[1]!) // R2 broken RET wrong
  const voidZ = S.zoneOf(gd('okunmus').bolgeler[2]!) // S3 void KABUL
  it('the fixture zones are the probe\'s', () => {
    expect([w.id, w.st, e.st, held.st, broken.st, voidZ.st]).toEqual(['kr-1', 'wait', 'eval', 'held', 'broken', 'void'])
  })

  it('state word + role (held / broken P17\'s; the other five P04\'s)', () => {
    expect(['held', 'broken', 'wait', 'eval', 'flat', 'expired', 'void', '·yeni·'].map(S.stateKey)).toEqual(['p17.durum.held', 'p17.durum.broken', 'durum.bekliyor', 'p04.durum.eval', 'p04.durum.flat', 'p04.durum.expired', 'p04.durum.void', 'p04.durum.void'])
    expect(['held', 'broken', 'eval', 'wait', 'flat', 'expired', 'void'].map(S.stateRole)).toEqual(['veri', 'zarar', 'amber', 'soluk', 'soluk', 'soluk', 'soluk'])
    expect(S.active('wait') && S.active('eval') && !S.active('held') && !S.active('void')).toBe(true)
    expect(S.tested('held') && S.tested('broken') && S.tested('flat') && !S.tested('expired') && !S.tested('void')).toBe(true)
  })
  it('right / wrong only when the server wrote it; the toast tail; the read word', () => {
    expect([S.rightKey(true), S.rightKey(false), S.rightKey(null)]).toEqual(['p09.dogru', 'p09.yanlis', null])
    expect([S.rightRole(true), S.rightRole(false)]).toEqual(['kazanc', 'zarar'])
    expect([S.tailKey(true), S.tailKey(false), S.tailKey(null)]).toEqual(['p17.olay.dogru', 'p17.olay.yanlis', null])
    expect([S.rightKey(held.dogru), S.rightKey(broken.dogru), S.rightKey(voidZ.dogru), S.rightKey(w.dogru), S.rightKey(e.dogru)]).toEqual(['p09.dogru', 'p09.yanlis', null, null, null])
    expect([S.readKey('KABUL'), S.readKey('RET'), S.readKey(null), S.readKey('YENIDEN')]).toEqual(['p17.okuma.KABUL', 'p17.okuma.RET', null, null])
  })
  it('format EN + TR', () => {
    expect([S.nameOf('S', 1), S.nameOf('R', 2), S.nameOf(held.side, held.n)]).toEqual(['S1', 'R2', 'S1'])
    expect([S.wickText(0.62, 'en'), S.wickText(0.62, 'tr'), S.wickText(null, 'en'), S.wickText(1.2, 'en'), S.wickText(0, 'en')]).toEqual(['62%', '%62', '—', '—', '0%'])
    expect([S.wickText(e.ol.fitil, 'en'), S.wickText(w.ol.fitil, 'tr')]).toEqual(['—', '%62'])
    expect([S.bodyText(3, 1, 'en'), S.bodyText(w.ol.govde1, w.ol.govde4, 'tr'), S.visitText(w.ol.ziyaret, 'en')]).toEqual(['3 · 1', '3 · 1', '2'])
    expect(S.rangeText(97150, 97420.5, 'en')).toBe(`${S.priceText(97150, 'en')} – ${S.priceText(97420.5, 'en')}`)
    expect(S.rangeText(97150, 97420.5, 'en')).toContain('97,150')
    expect(S.rangeText(97150, 97420.5, 'tr')).toContain('97.150')
    expect([S.distanceText(2.01, 829.6, 'en'), S.distanceText(2.01, 829.6, 'tr'), S.distanceText(null, null, 'en')]).toEqual(['2.01 ATR · $830', '2,01 ATR · $830', '—'])
    expect(S.distanceText(w.uzaklikAtr, w.uzaklikFiyat, 'en').startsWith('2.01 ATR')).toBe(true)
    expect(S.distanceText(e.uzaklikAtr, e.uzaklikFiyat, 'en')).toBe('—')
    expect([S.moveBackText(0.29, 1, 'en'), S.moveBackText(0.29, 1, 'tr'), S.moveBackText(null, 1, 'en'), S.moveBackText(1.04, null, 'en'), S.moveBackText(held.bestAtr, 1, 'en')]).toEqual([
      '0.29 / 1.00 ATR',
      '0,29 / 1,00 ATR',
      '— / 1.00 ATR',
      '1.04 / — ATR',
      '1.04 / 1.00 ATR',
    ])
    expect([S.tallText(0.66, 'en'), S.tallText(0.66, 'tr')]).toEqual(['0.66', '0,66'])
    const clock = () => '10:00'
    expect([S.atAndPrice(1, 98250.1, clock, 'en'), S.atAndPrice(null, 98250.1, clock, 'en'), S.atAndPrice(1, null, clock, 'en')]).toEqual([`10:00 · ${S.priceText(98250.1, 'en')}`, '—', '—'])
  })
  it('CANDLE n/K: scoring closes+1, ended closes, clamped at K; waiting / void / not tested none', () => {
    const c = (st: string, closes: number | null, k = 6) => S.candleOf(st, closes, k)
    expect([c('eval', 2), c('eval', null), c('eval', 9), c('held', 3), c('broken', 9), c('flat', null), c('wait', null), c('void', null), c('expired', 2), c('eval', 2, 0)]).toEqual([3, 1, 6, 3, 6, 0, null, null, null, 1])
    expect([S.candleOf(e.st, e.closes, e.puanMumu), S.candleOf(held.st, held.closes, held.puanMumu), S.candleText(3, 6, 'en')]).toEqual([3, 3, '3 / 6'])
  })
  it('N1: the ATR(14) header', () => {
    expect([S.atrHeader(412.75, 400), S.atrHeader(null, 400), S.atrHeader(null, null), S.atrHeader(gd('kilitli').atr, on('taslak-acik').atr), S.atrHeader(gd('bekleme').atr, null)]).toEqual([412.75, 400, null, 412.75, 412.75])
  })
  it('list (open by n, ended latest first, ≤ 3) and focus (scoring › latest tested › nearest waiting)', () => {
    expect(S.list([voidZ, broken, held, e, w]).map((z) => z.id)).toEqual(['kr-1', 'kr-2', 'kr-2'])
    expect(S.list([voidZ, broken, held]).map((z) => z.st)).toEqual(['broken', 'held', 'void'])
    expect(S.list([e, w]).map((z) => z.n)).toEqual([1, 2])
    expect(S.list([])).toEqual([])
    expect(S.focus([w, e, held])?.id).toBe(e.id)
    expect(S.focus([w, held, broken])?.st).toBe('broken')
    expect(S.focus([w, voidZ])?.id).toBe(w.id)
    expect(S.focus([voidZ])).toBeNull()
    const far = { ...w, id: 'u', n: 9, side: 'R', uzaklikAtr: 5, uzaklikFiyat: 2000 }
    const none = { ...w, id: 'x', n: 8, side: 'R', uzaklikAtr: null, uzaklikFiyat: null }
    expect(S.focus([far, w, none])?.id).toBe(w.id)
    expect(S.focus([none])).toBeNull()
  })
  it('bands (P04\'s rule and fills)', () => {
    const b = S.bands([w, e, held, voidZ], 1762490000000)
    expect(b.map((x) => x.role)).toEqual(['destek', 'direnc', 'soluk'])
    expect(b.map((x) => x.fill)).toEqual([0.16, 0.16, 0.1])
    expect(S.bands([held], null)).toEqual([])
    expect(S.bands([w], null).length).toBe(1)
    expect([b[0]!.top, b[0]!.bottom]).toEqual([97420.5, 97150])
    expect(S.draftBand(97420.5, 97150)).toEqual({ id: 'taslak', top: 97420.5, bottom: 97150, role: 'taslak', fill: 0.22 })
    expect(S.draftBand(on('taslak-acik').taslak!.y0, on('taslak-acik').taslak!.y1).top).toBe(97420.5)
    // iOS SKP17Sunum.dolgu* = SKBolgeSunum.dolgu* (the guard's equality) → the web reuses P04's constants.
    expect([S.FILLS.watched, S.FILLS.ended, S.FILLS.draft]).toEqual([FILL_WATCHED, FILL_ENDED, FILL_DRAFT])
    expect(PARTS).toMatch(/static let dolguIzlenen = 0\.16\n\s*static let dolguBiten = 0\.10\n\s*static let dolguTaslak = 0\.22/)
  })
  it('the panel mode (order)', () => {
    const p = (o: Partial<Parameters<typeof S.panel>[0]>) => S.panel({ readFailed: false, chartOffline: false, hasPreview: true, previewReason: null, recordPending: false, hasDraft: false, free: 3, ...o })
    expect(p({ readFailed: true, recordPending: true, hasDraft: true })).toEqual({ kind: 'offline' })
    expect(p({ chartOffline: true, hasDraft: true })).toEqual({ kind: 'offline' })
    expect(p({ previewReason: on('kilit-offline').neden })).toEqual({ kind: 'offline' })
    expect(p({ recordPending: true, hasDraft: true })).toEqual({ kind: 'record' })
    expect(p({ previewReason: 'MAXZ', hasDraft: true, free: 0 })).toEqual({ kind: 'draft' })
    expect(p({ previewReason: 'HAZIR_DEGIL' })).toEqual({ kind: 'lock', reason: 'HAZIR_DEGIL' })
    expect(p({ previewReason: on('kilit-tur-dolu').neden, free: on('kilit-tur-dolu').serbest })).toEqual({ kind: 'lock', reason: 'TUR_DOLU' })
    expect(p({ previewReason: '·yeni·' })).toEqual({ kind: 'lock', reason: '·yeni·' })
    expect(p({ previewReason: on('taslaksiz').neden, free: on('taslaksiz').serbest })).toEqual({ kind: 'empty', free: 3 })
    expect(p({ free: null })).toEqual({ kind: 'empty', free: null })
    expect(p({ hasPreview: false, free: null })).toEqual({ kind: 'loading' })
    expect(p({ hasPreview: false, recordPending: true, free: null })).toEqual({ kind: 'record' })
    expect(p({ recordPending: gd('kilitli').kayitBekleniyor, free: gd('kilitli').sayac.serbest })).toEqual({ kind: 'record' })
  })
  it('lock / refusal words', () => {
    expect(['MAXZ', 'TUR_DOLU', 'HAZIR_DEGIL', 'OFFLINE', '·yeni·'].map(S.lockKey)).toEqual(['p17.ret.MAXZ', 'p17.ret.TUR_DOLU', 'p17.kilit.HAZIR_DEGIL', 'p17.kilit.OFFLINE', null])
    for (const r of ['MAXZ', 'FIYATI_KAPSIYOR', 'FIYATA_YAKIN', 'TUR_DOLU', 'ZIYARET_YOK']) expect(S.refusalKey(r)).toBe(`p17.ret.${r}`)
    expect(S.refusalKey('·yeni·')).toBeNull()
    expect([S.refusalKey(String(on('taslak-ziyaret-yok').taslak!.ret)), S.refusalKey(String(on('taslak-fiyata-yakin').taslak!.ret))]).toEqual(['p17.ret.ZIYARET_YOK', 'p17.ret.FIYATA_YAKIN'])
  })
  it('the buttons and the drawing lock', () => {
    const r = (x: S.Preview) => (x.taslak?.ret != null ? String(x.taslak.ret) : null)
    expect(S.BUTTONS).toEqual(['KABUL', 'RET', 'YENIDEN'])
    expect(S.buttonsOpen(on('taslak-acik').kilitAcik, r(on('taslak-acik')), false, false)).toBe(true)
    expect(S.buttonsOpen(on('taslak-ziyaret-yok').kilitAcik, r(on('taslak-ziyaret-yok')), false, false)).toBe(false)
    expect(S.buttonsOpen(on('kilit-tur-dolu').kilitAcik, r(on('kilit-tur-dolu')), false, false)).toBe(false)
    expect([S.buttonsOpen(true, null, true, false), S.buttonsOpen(true, null, false, true), S.buttonsOpen(true, '·yeni·', false, false), S.buttonsOpen(false, null, false, false)]).toEqual([false, false, false, false])
    expect([S.drawLocked(false, true, true), S.drawLocked(true, true, true), S.drawLocked(false, false, true), S.drawLocked(false, null, true), S.drawLocked(false, true, false)]).toEqual([false, true, true, true, true])
    expect([S.draftSide(100, 120, 90), S.draftSide(100, 120, 200), S.draftSide(100, 120, null)]).toEqual(['S', 'R', null])
  })
  it('the request bodies (iOS SKTrainKabulRetIstek): query a · b · dokunus; decision {cizim, okuma}', () => {
    const d = { a: 97150, b: 97420.5, tap: false }
    expect(S.previewQuery(null)).toEqual({})
    expect(S.previewQuery(d)).toEqual({ a: '97150', b: '97420.5', dokunus: '0' })
    expect(S.previewQuery({ ...d, tap: true }).dokunus).toBe('1')
    expect(S.decisionBody(d, 'RET')).toEqual({ cizim: { a: 97150, b: 97420.5, dokunus: false }, okuma: 'RET' })
    const istek = /enum SKTrainKabulRetIstek \{[\s\S]*?\n\}/.exec(git('CryptoHighway/SK/Train/SKTrainModelleri.swift'))![0]
    expect(istek).toContain('[("a", String(a)), ("b", String(b)), ("dokunus", dokunus ? "1" : "0")]')
    expect(istek).toContain('["cizim": .nesne(["a": .sayi(a), "b": .sayi(b), "dokunus": .mantik(dokunus)]), "okuma": .metin(okuma.rawValue)]')
  })

  // ── I-P17b the scorecard (probe `karneSinavi`; words = the iOS EN defaults through the web catalog keys) ──────────────
  const zs = [
    { n: 1, side: 'S', st: 'held', okuma: 'RET', ol: { fitil: 0.62 }, dogru: true },
    { n: 2, side: 'R', st: 'broken', okuma: 'KABUL', ol: { fitil: null }, dogru: false },
    { n: 3, side: 'S', st: 'void', okuma: 'RET', ol: { fitil: 0.5 }, dogru: null },
    { n: 4, side: 'R', st: 'wait', okuma: '?', ol: { fitil: 1.2 }, dogru: null },
  ]
  it('the zone table: roles, words, the drop of a broken record, the VOID footnote', () => {
    const W = words('en')
    const s = S.zoneRows(zs, W)
    expect(s.length).toBe(4)
    expect([s[0]!.name, s[1]!.name]).toEqual([{ text: 'S1', role: 'veri' }, { text: 'R2', role: 'zarar' }])
    expect([s[0]!.read.text, s[1]!.read.text, s[3]!.read.text]).toEqual(['REJECTED', 'ACCEPTED', '—'])
    expect([s[0]!.wick.text, s[1]!.wick.text, s[3]!.wick.text]).toEqual(['62%', '—', '—'])
    expect([s[0]!.result, s[1]!.result, s[2]!.result]).toEqual([{ text: 'TURNED', role: 'veri' }, { text: 'THROUGH', role: 'zarar' }, { text: 'VOID · NO DATA', role: 'soluk' }])
    expect([s[0]!.mark, s[1]!.mark, s[2]!.mark]).toEqual([{ text: 'RIGHT', role: 'kazanc' }, { text: 'WRONG', role: 'zarar' }, { text: '—', role: 'soluk' }])
    expect(S.zoneRows([{ n: 'x' }, 'y'], W)).toEqual([])
    expect(S.voidNotes(zs, W)).toEqual(['S3: no trade record for its touch. VOID, no points.'])
    expect(S.voidNotes([zs[0]], W)).toEqual([])
  })
  it('frame 4 numbers, closing badge, ALL ROUNDS, frame 5 (ready · waiting)', () => {
    const W = words('en')
    const t: S.RoundIn = { okunan: 3, ulasti: 2, dogruA: 1, dogruB: 2, retA: 1, retB: 2, kabulA: 0, kabulB: 0, kilitAtr: 319.28, voidN: 1 }
    const say = S.roundLines(t, W)
    expect(say.map((x) => x.label)).toEqual(['CALLED', 'REACHED BY PRICE', 'READ RIGHT', 'REJECTED → TURNED', 'ACCEPTED → NO TURN', 'ATR AT LOCK · AVG', 'VOID'])
    expect(say.map((x) => x.value.text)).toEqual(['3', '2', '1 / 2', '1 / 2', '—', '$319.28', '1'])
    expect([say[2]!.value.role, say[4]!.value.role, say[5]!.value.role]).toEqual(['kazanc', 'soluk', 'veri'])
    const empty = S.roundLines({ okunan: 0, ulasti: 0, dogruA: 0, dogruB: 0, retA: 0, retB: 0, kabulA: 0, kabulB: 0, kilitAtr: null, voidN: 0 }, W)
    expect(empty.length).toBe(6)
    expect(new Set(empty.map((x) => x.value.text))).toEqual(new Set(['—']))
    expect(S.roundLines(t, words('tr'))[5]!.value.text).toBe('$319,28')
    expect([S.hasRead({ tur: { okunan: 1 } }), S.hasRead({ tur: { okunan: 0 } }), S.hasRead(null)]).toEqual([true, false, false])
    const W2 = words('en')
    const kap = (c: string, roundVoid = false) => S.closing({ campaign: c, roundVoid, roundSentence: 'TUR', expiredLine: 'SURE', streakLine: 'SERI' }, W2)
    expect(kap('ACIK')).toEqual({ badge: { text: 'OPEN', role: 'soluk' }, note: 'TUR' })
    expect(kap('ACIK', true).badge.text).toBe('OPEN')
    expect(kap('SURESI_DOLDU')).toEqual({ badge: { text: W2.t('durum.suresiDoldu'), role: 'soluk' }, note: 'SURE' })
    expect(kap('SURESI_DOLDU', true).badge.text).toBe(W2.t('durum.suresiDoldu'))
    expect(kap('BITTI', true)).toEqual({ badge: { text: 'VOID · NO DATA', role: 'vurgu' }, note: null })
    expect(kap('VOID').badge.text).toBe('VOID · NO DATA')
    expect(kap('BITTI')).toEqual({ badge: { text: 'Daily Streak', role: 'kazanc' }, note: 'SERI' })
    expect(kap('·bilinmeyen·')).toEqual({ badge: { text: '—', role: 'soluk' }, note: null })
    const ready: S.LessonIn = { okunan: 6, puanlanan: 5, dogruSayisi: 3, dogruOk: 3, dogruN: 5, ortFitil: 0.558, ortZiyaret: 2.4, hicUlasilmadi: 1, kilitAtr: 319.28 }
    const d = S.lessonPart(ready, W2)
    expect(d.title).toBe('AFTER 5 SCORED ZONES')
    expect(d.right).toEqual({ text: '3 / 5', role: 'kazanc' })
    expect(d.lines.map((x) => x.value.text)).toEqual(['56%', '2.4', '1', '$319.28'])
    expect(d.empty).toBeNull()
    const wait = S.lessonPart({ okunan: 9, puanlanan: 2, dogruSayisi: 1, dogruOk: null, dogruN: null, ortFitil: null, ortZiyaret: null, hicUlasilmadi: 7, kilitAtr: null }, W2)
    expect(wait.title).toBe('READ RESULTS')
    expect(wait.right).toEqual({ text: '—', role: 'soluk' })
    expect(new Set(wait.lines.map((x) => x.value.text))).toEqual(new Set(['—']))
    expect(wait.empty).toBe('The sentence comes after 3 scored zones, from your own reads. Scored so far: 2.')
    expect(S.allRounds(ready, W2)).toBe('6 called · 5 scored · 3 right')
    expect(S.allRounds(null, W2)).toBe('—')
    expect(S.allRounds({ ...ready, okunan: 0 }, W2)).toBe('—')
    expect(S.atrAvgText(null, 'en')).toBe('—')
  })
  it('the iOS fixture scorecards pass the readers field by field', () => {
    for (const x of T9.turKarnesi) expect(S.roundIn(x.yanit), x.ad).not.toBeNull()
    for (const x of T9.dersKarnesi) expect(S.lessonIn(x.yanit), x.ad).not.toBeNull()
    expect(S.roundIn({ okunan: 1 })).toBeNull()
    expect(S.lessonIn({})).toBeNull()
  })
  it('EN key names: the probe\'s iOS keys are the web keys with the `sk.train.` prefix', () => {
    for (const k of ['sk.train.p17.durum.held', 'sk.train.p04.durum.eval', 'sk.train.p09.dogru', 'sk.train.p17.olay.dogru', 'sk.train.p17.okuma.KABUL', 'sk.train.p17.ret.ZIYARET_YOK', 'sk.train.p17.kilit.HAZIR_DEGIL']) expect(PROBE).toContain(`"${k}"`)
    expect(EN.t('x')).toBe('x')
  })
})

describe('T2 the Server', () => {
  const lessonJson = JSON.parse(readFileSync(join(SERVER, 'src/content/sk/train/dersler/p17.json'), 'utf8')) as { kalip: string; durum: string; sabitler: Record<string, { deger: unknown }> }
  const schema = readFileSync(join(SERVER, 'src/features/sk-train/train.schema.ts'), 'utf8')
  it('P17 is `kabul-ret`, `denetimli` → not playable in the list (K3); the view is registered', () => {
    expect(lessonJson.kalip).toBe('kabul-ret')
    expect(lessonJson.durum).toBe('denetimli')
    expect(PLAYABLE_PATTERNS).not.toContain('kabul-ret')
    expect(PATTERN_VIEWS['kabul-ret']).toBe(AcceptReject)
    expect(SCORECARD_SECTIONS.P17).toBe(P17Scorecard)
  })
  it('the constants the view reads: SYM · IV · IV4 · K · AWAY · FAR · MAXZ · MINGAP', () => {
    const c = lessonJson.sabitler
    expect([c.SYM?.deger, c.IV?.deger, c.IV4?.deger, c.K?.deger, c.AWAY?.deger, c.FAR?.deger, c.MAXZ?.deger, c.MINGAP?.deger]).toEqual(['BTCUSDT', '1h', '4h', 6, 1, 4, 3, 0.25])
  })
  it('the refusal and lock reasons = the Server\'s lists', () => {
    expect(schema).toContain("export const BOLGE_RET_NEDENLERI = ['MAXZ', 'FIYATI_KAPSIYOR', 'FIYATA_YAKIN', 'TUR_DOLU'] as const;")
    expect(schema).toContain("export const KABUL_RET_RET_NEDENLERI = [...BOLGE_RET_NEDENLERI, 'ZIYARET_YOK'] as const;")
    expect([...S.REFUSALS]).toEqual(['MAXZ', 'FIYATI_KAPSIYOR', 'FIYATA_YAKIN', 'TUR_DOLU', 'ZIYARET_YOK'])
    expect(schema).toContain("export const KABUL_RET_KILIT_NEDENLERI = ['MAXZ', 'TUR_DOLU', 'HAZIR_DEGIL', 'OFFLINE'] as const;")
  })
  it('the iOS fixtures pass the generated readers (the Server schema)', () => {
    for (const x of T9.gorunurDurum) expect(readVisible(x.yanit), x.ad).not.toBeNull()
    for (const x of T9.onizleme) expect(readPreview(Object.assign({ kalip: 'kabul-ret', canli: null }, x.yanit)), x.ad).not.toBeNull()
    const v = JSON.parse(VITRIN_RAW) as { haller: Record<string, { onizleme: unknown }> }
    for (const [ad, h] of Object.entries(v.haller)) if (h.onizleme) expect(readPreview(h.onizleme), ad).not.toBeNull()
  })
})

describe('T3 the words = iOS EN + TR bytes', () => {
  const said = () => {
    const src = read('src/screens/train/patterns/AcceptReject.tsx') + read('src/screens/train/patterns/AcceptRejectParts.tsx') + read('src/screens/train/patterns/accept-reject/sunum.ts')
    return [...new Set([...src.matchAll(/[`']((?:p17|p04|p09|p03|p12|p16|durum|etiket)\.[A-Za-z0-9.]+)[`']/g)].map((m) => m[1]!))].sort()
  }
  const iosLine = (strings: string, k: string) =>
    new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm')
      .exec(strings)
      ?.[1]?.replace(/%1\$@/g, '{{p1}}')
      .replace(/%2\$@/g, '{{p2}}')
      .replace(/%3\$@/g, '{{p3}}')
      .replace(/%@/g, '{{p1}}') ?? null
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: every key the view says`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const web = JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>
      const keys = [...said(), ...S.REFUSALS.map((r) => `p17.ret.${r}`), 'p17.kilit.HAZIR_DEGIL', 'p17.kilit.OFFLINE', 'p17.okuma.KABUL', 'p17.okuma.RET'].filter((k, i, a) => a.indexOf(k) === i)
      expect(keys).toEqual(expect.arrayContaining(['p17.okuma.KABUL', 'p17.yeniden', 'p17.taslak.soru', 'p17.yuva', 'p17.atrBaslik', 'p17.donmeNotu', 'p17.kilit.offlineKorunur', 'p17.okumalarin', 'p17.tumTurlarSatir', 'p09.dogru', 'p04.uzaklik']))
      expect(keys.filter((k) => web[k] == null || web[k] !== iosLine(strings, `sk.train.${k}`)).map((k) => [k, web[k], iosLine(strings, `sk.train.${k}`)])).toEqual([])
    })
  }
})

describe('T4 doctrine', () => {
  const view = read('src/screens/train/patterns/AcceptReject.tsx')
  const parts = read('src/screens/train/patterns/AcceptRejectParts.tsx')
  const pure = read('src/screens/train/patterns/accept-reject/sunum.ts')
  it('no literal colour, no * 100, no React in the pure layer', () => {
    expect(view + parts + pure).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/)
    expect(view + parts + pure).not.toMatch(/\* ?100\b/)
    expect(pure).not.toMatch(/from 'react'|use[A-Z]\w*\(|palette|className|<[a-z]+[ >/]/)
  })
  it('one TrainChart; the drawing\'s prices from the chart\'s scale only (DragEvent.price); one request builder each', () => {
    expect(view.match(/<TrainChart\b/g)?.length).toBe(1)
    expect(view).not.toMatch(/createChart|coordinateToPrice/)
    expect(view).toMatch(/startPrice: e\.price/)
    expect(view).toMatch(/openRound\('kabul-ret', decisionBody\(draft, read\)\)/)
    expect(view).toMatch(/fetchPreview\(campaign\.id, previewQuery\(draft\), readPreview, c\.signal\)/)
    expect(parts).not.toMatch(/\bfetch\w*\(|openRound/)
  })
  it('the registry lines', () => {
    expect(read('src/screens/train/patterns/index.tsx')).toMatch(/'kabul-ret': AcceptReject,/)
    expect(read('src/screens/train/scorecard/byPattern.tsx')).toMatch(/P17: P17Scorecard,/)
  })
})

// ── T5 drawn from iOS's vitrin fixture ──────────────────────────────────────────────────────────────────────────────
type Hal = { sefer: unknown; onizleme: S.Preview | null; taslak: { a: number; b: number; dokunus: boolean } | null }
const V = JSON.parse(VITRIN_RAW) as { ders: unknown; dersTr: unknown; haller: Record<string, Hal> }
const lessonOf = (l: 'en' | 'tr') => parseLessonDetail(l === 'en' ? V.ders : V.dersTr) as LessonDetail
const campaignOf = (h: string) => parseCampaign(V.haller[h]!.sefer) as Campaign
const player = { failure: null, refusal: null, busy: false, openRound: async () => null, decide: async () => null, refresh: async () => true } as unknown as Player
const html = (el: React.ReactElement) => renderToStaticMarkup(el)
const noop = () => undefined

describe('T5 drawn EN + TR (iOS vitrin states)', () => {
  it('every state parses (campaign + lesson)', () => {
    for (const h of Object.keys(V.haller)) expect(campaignOf(h), h).not.toBeNull()
    expect(lessonOf('en')?.pattern).toBe('kabul-ret')
  })
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: the panel — draft card, refusal, lock HAZIR_DEGIL, empty slots, OFFLINE, record`, () => {
      setLang(l)
      const W = words(l)
      const draft = html(createElement(DraftCard, { preview: V.haller.taslak!.onizleme, busy: false, offline: false, minGap: 0.25, onRead: noop, onRedraw: noop }))
      expect(draft).toContain(W.t('p17.okuma.KABUL'))
      expect(draft).toContain(W.t('p17.okuma.RET'))
      expect(draft).toContain(W.t('p17.yeniden'))
      expect(draft).toContain(W.t('p17.taslak.soru'))
      expect(draft.match(/<button[^>]*disabled=""/g)).toBeNull()
      const t = V.haller.taslak!.onizleme!.taslak!
      expect(draft).toContain(S.rangeText(t.y0, t.y1, l))
      // 375 px frame (W-17 kare): the range is never cut — its span carries no `truncate`, the head row wraps.
      const at = draft.indexOf(`>${S.rangeText(t.y0, t.y1, l)}<`)
      expect(draft.slice(draft.lastIndexOf('class="', at), at)).not.toContain('truncate')
      expect(draft).toMatch(/flex flex-wrap items-center gap-x-2/)
      const ret = html(createElement(DraftCard, { preview: V.haller.ret!.onizleme, busy: false, offline: false, minGap: 0.25, onRead: noop, onRedraw: noop }))
      const r = String(V.haller.ret!.onizleme!.taslak!.ret)
      expect(ret).toContain(W.t(S.refusalKey(r)!, { p1: l === 'en' ? '0.25' : '0,25' }).replace(/'/g, '&#x27;'))
      expect(ret.match(/<button[^>]*disabled=""/g)?.length).toBe(2) // ACCEPTED · REJECTED off, REDRAW on
      const pb = (mode: S.Panel, preview: S.Preview | null) => html(createElement(PanelBody, { mode, preview, busy: false, offline: false, maxz: 3, minGap: 0.25, onRead: noop, onRedraw: noop }))
      expect(pb({ kind: 'lock', reason: 'HAZIR_DEGIL' }, V.haller['hazir-degil']!.onizleme)).toContain(W.t('p17.kilit.HAZIR_DEGIL', { p1: '21' }))
      expect(pb({ kind: 'lock', reason: 'HAZIR_DEGIL' }, null)).toContain(W.t('p17.kilit.HAZIR_DEGIL', { p1: '—' }))
      expect(pb({ kind: 'empty', free: 3 }, V.haller.bos!.onizleme)).toContain(W.t('p17.yuva', { p1: '3', p2: '3' }))
      expect(pb({ kind: 'offline' }, null)).toContain(W.t('p17.kilit.offlineKorunur').slice(0, 20))
      expect(pb({ kind: 'record' }, null)).toContain(W.t('p17.kayitBekleniyor'))
      expect(pb({ kind: 'lock', reason: '·yeni·' }, null)).toContain('>—<')
    })
    it(`${l}: zone rows + focus card (waiting · scoring · ended · none)`, () => {
      setLang(l)
      const W = words(l)
      const lesson = lessonOf(l)
      for (const h of ['bekliyor', 'puanlaniyor', 'void']) {
        const c = campaignOf(h)
        const zs = allZones(c)
        expect(zs.length, h).toBeGreaterThan(0)
        for (const z of zs) {
          const out = html(createElement(ZoneRows, { zone: z, raw: null, far: 4, away: 1, sentences: lesson.resultSentences }))
          expect(out).toContain(S.rangeText(z.y0, z.y1, l))
          expect(out).toContain(W.t(S.stateKey(z.st)))
        }
        const f = S.focus(zs)
        const fc = html(createElement(FocusCard, { zone: f, far: 4, away: 1, k: 6 }))
        expect(fc).toContain(W.t('p17.okumanBaslik'))
        expect(fc).toContain(W.t('p17.donmeNotu', { p1: '6' }))
        if (f) expect(fc).toContain(W.t('p17.donmeEsigi'))
      }
      const none = html(createElement(FocusCard, { zone: null, far: 4, away: 1, k: 6 }))
      expect(none).toContain(W.t('p17.bolgeYok'))
      expect(none).toContain(W.t('p17.okumaIpucu'))
    })
    it(`${l}: the scorecard (open · ended · few · expired · void) and the whole view offline`, () => {
      setLang(l)
      const W = words(l)
      const lesson = lessonOf(l)
      for (const h of ['karne-ara', 'karne-bitti', 'karne-az', 'karne-sure', 'karne-void']) {
        const c = campaignOf(h)
        const sc = (c.scorecard ?? c.interimScorecard) as Record<string, unknown>
        const out = html(createElement(P17Scorecard, { lesson, campaign: c, scorecard: sc }))
        expect(out, h).toContain('data-p17-scorecard')
        expect(out, h).toContain(W.t('p17.okumalarin'))
        expect(out, h).toContain(W.t('p09.turKapanisi'))
        expect(scorecardZones(c).length, h).toBeGreaterThan(0)
        // 375 px frame: a long state word (VOID · NO DATA) wraps in its column, never cut.
        expect(out, h).toMatch(/break-words tabular-nums/)
      }
      expect(html(createElement(P17Scorecard, { lesson, campaign: campaignOf('karne-az'), scorecard: campaignOf('karne-az').scorecard as Record<string, unknown> }))).toContain(W.t('p17.okumaSonuclari'))
      const view = html(createElement(AcceptReject, { lesson, campaign: campaignOf('bekliyor'), player }))
      expect(view).toContain('data-train-p17')
      expect(view).toContain('data-p17-panel="offline"') // no live feed in the test → OFFLINE, never a made-up price
      expect(view).toContain(W.t('p17.kilit.OFFLINE'))
    })
    it(`${l}: the server's event sentence in the zone row · a running scorecard waits for a read · a closed round's records`, () => {
      setLang(l)
      const lesson = lessonOf(l)
      // The zone row says the server's `olay` (iOS fixture `puanlaniyor`: train:p04.olay.degdi) in the lesson's own words.
      const c = campaignOf('puanlaniyor')
      const raw = allRawZones(c).find((z) => (z as { olay?: unknown }).olay != null) as { olay: Parameters<typeof sentenceText>[0] } | undefined
      expect(raw).toBeDefined()
      const said = sentenceText(raw!.olay, lesson.resultSentences)
      expect(said).toBeTruthy()
      const zone = S.zoneOf(raw as unknown as Parameters<typeof S.zoneOf>[0])
      // An unknown read (a newer server word) gets no word: only KABUL / RET are said.
      expect(S.zoneOf({ ...(raw as object), okuma: 'YENI' } as unknown as Parameters<typeof S.zoneOf>[0]).okuma).toBeNull()
      expect(S.zoneOf({ ...(raw as object), okuma: 'RET' } as unknown as Parameters<typeof S.zoneOf>[0]).okuma).toBe('RET')
      const row = html(createElement(ZoneRows, { zone, raw: { bitisMs: null, olay: raw!.olay }, far: 4, away: 1, sentences: lesson.resultSentences }))
      expect(row).toContain(said!.replace(/'/g, '&#x27;'))
      // I-P17b: while the campaign runs the scorecard waits for the server's `tur.okunan > 0`.
      const ara = campaignOf('karne-ara')
      const k = ara.interimScorecard as Record<string, unknown>
      expect(ara.state).toBe('ACIK')
      const unread = { ...k, tur: { ...(k.tur as object), okunan: 0 } }
      expect(html(createElement(P17Scorecard, { lesson, campaign: ara, scorecard: unread }))).toBe('')
      expect(html(createElement(P17Scorecard, { lesson, campaign: ara, scorecard: k }))).toContain('data-p17-scorecard')
      // A closed round's scorecard reads its records (`sonuc.bolgeKayitlari`), not its live zones.
      const done = campaignOf('tur-bitti')
      const rec = (done.rounds[0]!.result as Record<string, unknown>).bolgeKayitlari as unknown[]
      expect(rec.length).toBeGreaterThan(0)
      expect(scorecardZones(done)).toEqual(rec)
      // The zone row's RIGHT / WRONG tail from the server's `dogru` (d2 Q5).
      const W = words(l)
      const right = allZones(campaignOf('karne-bitti')).find((z) => z.dogru === true)
      expect(right).toBeDefined()
      const rowOf = (z: S.Zone) => html(createElement(ZoneRows, { zone: z, raw: null, far: 4, away: 1, sentences: lesson.resultSentences }))
      expect(rowOf(right!)).toContain(W.t('p17.olay.dogru').replace(/'/g, '&#x27;'))
      expect(rowOf({ ...right!, dogru: false })).toContain(W.t('p17.olay.yanlis').replace(/'/g, '&#x27;'))
      expect(rowOf({ ...right!, dogru: null })).not.toContain(W.t('p17.olay.dogru').replace(/'/g, '&#x27;'))
      // A refused call says P17's own reason (FIYATA_YAKIN carries MINGAP), not the general line.
      const refused = html(createElement(() => createElement(CallFailure, { failure: 'INVALID_DECISION', reason: 'FIYATA_YAKIN', minGap: 0.25, words: useTrainWords() })))
      expect(refused).toContain(W.t(S.refusalKey('FIYATA_YAKIN')!, { p1: l === 'en' ? '0.25' : '0,25' }).replace(/'/g, '&#x27;'))
    })
  }
})
