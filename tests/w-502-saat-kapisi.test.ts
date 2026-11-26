// issue 502 · the Train window gate on P03 and P18 (the P16 #214 role) on the Train clock (iOS issue 500, Server issue 436 path 1).
//   K1 the one gate `windowShut` (iOS SKKalipCagri.pencereKapandi, the server's 409 rule `now ≥ sonKararMs`): shut AT the
//      boundary ms, open one ms before; no `sonKararMs` → never shut
//   K2 P03: at the boundary ENTER NOW / WAIT / PASS leave for «Decision window closed.», one ms before they stand; the badge
//      of a shut call is muted WAITING without the dot (issue 435); the server's 409 opens the same line
//   K3 P18: the same boundary on the CALL card — the reading keys and the pick instruction (issue 437) leave, the badge and the
//      book row say muted WAITING instead of CALL OPEN (issue 435); a WINDOW card is never «shut» by it
//   K4 the Train clock: GET /sk/time `saatOfsetMs` (optional, absent → 0) is taken off `epochMs` — the gate follows the
//      server's WALL clock at a presenter offset of +X and −X (the game clock keeps the offset; Train never reads it)
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { setLang } from '../src/i18n'
import { parseServerTime, wallEpochMs, type ServerTime } from '../src/api/sk'
import { OFFSET_NOISE_MS, denoised, offsetFrom, wallOffsetFrom } from '../src/api/sync'
import { setTrainOffset, trainNow, trainOffset } from '../src/core/clock'
import { parseCampaign, type Round } from '../src/api/train'
import { CallBadge, CallWindow, awaitingCall, leftSpoken, leftText, p03Shut, windowShut } from '../src/screens/train/patterns/Breakout'
import { P18ScorecardView } from '../src/screens/train/patterns/FlowParts'
import { FlowView, callClosed, lessonSetup, type FlowViewProps } from '../src/screens/train/patterns/Flow'
import { appWords, badgeOf, bookText, readPreview, readVisible, readWatch, type ActiveCard } from '../src/screens/train/patterns/flow/sunum'

const ROOT = resolve(import.meta.dirname, '..')
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
// A fixed instant (no wall clock in tests, w-saat-test C2): 2026-11-26 03:00:00 UTC.
const T0 = 1_795_662_000_000
const HOUR = 3_600_000

afterEach(() => {
  setTrainOffset(0)
  vi.useRealTimers()
})
afterAll(() => setLang('en'))

describe('K1 the one gate', () => {
  it('shut at the boundary ms, open one ms before, never without an end', () => {
    expect([windowShut(T0, T0 - 1), windowShut(T0, T0), windowShut(T0, T0 + 1), windowShut(null, T0)]).toEqual([false, true, true, false])
  })
})

// ── K2 P03 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const p03Round = (sonKararMs: number | null): Round =>
  awaitingCall(
    parseCampaign({
      id: 'c', dersId: 'P03', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: 5, bitenTur: 0, acildi: new Date(T0 - 72_000).toISOString(), karne: null, araKarne: null, siradakiTur: null, p03Izleme: null,
      turlar: [{ id: 'b', sira: 1, kalip: 'cagri', durum: 'BEKLIYOR', sembol: 'BTCUSDT', aralik: '15m', karar: { yon: 1, ust: 64250.5, alt: 63010.25, seviye: 64250.5, ortHacim: 812.3 }, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: 'x', kapandi: null, kararAni: null, dolumlar: [], gorunurDurum: { secim: null, sonKararMs, puanlanan: 0, puanMumu: 5, dogrulandi: null, turYeri: null } }],
    })!,
  )!
const p03 = (r: Round, nowMs?: number, closed = false) => renderToStaticMarkup(createElement(CallWindow, { round: r, callSec: 60, candlesN: 20, closed, busy: false, failureLine: null, nowMs, onDecide: () => {} }))

describe('K2 P03', () => {
  it('the keys stand one ms before `sonKararMs` and leave for one line at it; 0:00 stays', () => {
    setLang('en')
    const r = p03Round(T0)
    const before = p03(r, T0 - 1)
    for (const k of ['data-p03-go', 'data-p03-wait', 'data-p03-pass']) expect(before, k).toContain(k)
    expect(before).not.toContain('The decision window has closed.')
    const at = p03(r, T0)
    for (const k of ['data-p03-go', 'data-p03-wait', 'data-p03-pass']) expect(at, k).not.toContain(k)
    expect(at).toContain('The decision window has closed.')
    expect(at).toContain('>0:00<')
    // the server's 409 opens the same line before the clock; no `sonKararMs` → the keys stay («closed» is not made up)
    expect(p03(r, T0 - 30_000, true)).toContain('The decision window has closed.')
    expect(p03(p03Round(null), T0 + HOUR)).toContain('data-p03-go')
    expect([p03Shut(r, null, T0 - 1), p03Shut(r, null, T0), p03Shut(r, 'b', T0 - 30_000), p03Shut(r, 'x', T0 - 1)]).toEqual([false, true, true, false])
  })
  it('issue 435: the shut call\'s badge is muted WAITING without the dot; open it is amber with the dot', () => {
    setLang('en')
    const r = p03Round(T0)
    const open = renderToStaticMarkup(createElement(CallBadge, { open: true, round: r, shut: false }))
    const shut = renderToStaticMarkup(createElement(CallBadge, { open: true, round: r, shut: true }))
    expect(open).toContain('WAITING')
    expect(shut).toContain('WAITING')
    // awaited: amber edge + the dot · shut: the muted edge, no dot
    expect(open).toContain('border-amber text-amber')
    expect(open).toContain('rounded-full')
    expect(shut).toContain('border-line text-amber-dim')
    expect(shut).not.toContain('rounded-full')
  })
  it('the screen reads one decision for the keys and the badge from one clock', () => {
    const view = read('src/screens/train/patterns/Breakout.tsx')
    expect(view).toContain('const shut = awaiting != null && p03Shut(awaiting, closedRound, now)')
    expect(view).toContain('badge={<CallBadge open={open} round={awaiting} shut={shut} />}')
    expect(view).toContain('closed={shut}')
    expect(view).toContain('nowMs={now}')
    expect(view).toContain('const shut = closed || windowShut(endMs, now)')
  })
})

// ── K3 P18 ───────────────────────────────────────────────────────────────────────────────────────────────────────────
type Scene = { ad: string; gorunur: unknown; izleme: unknown; onizleme: unknown; karne: unknown }
const SRV = JSON.parse(read('karne/web/w-18/fikstur.json')) as { constants: Record<string, { deger: unknown }>; scenes: Scene[] }
const SETUP = lessonSetup(Object.fromEntries(Object.entries(SRV.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))
const sc = SRV.scenes.find((s) => s.ad === 'cagri')!
const G = readVisible(sc.gorunur)!
const CALL = G.etkinKart!
const draw = (nowMs: number, over: Partial<FlowViewProps> = {}) => {
  setLang('en')
  const p: FlowViewProps = {
    setup: SETUP, campaignOpen: true, g: G, watch: readWatch(sc.izleme), selected: null, onSelect: () => {}, readFailed: false, openFailure: null, busy: false, onPick: () => {},
    pickFailure: null, closedW: null, preview: readPreview(sc.onizleme), nowMs, chart: false, ...over,
  }
  return renderToStaticMarkup(createElement(FlowView, p))
}
const EN = appWords('en')

describe('K3 P18', () => {
  it('the fixture call has its `sonKararMs`', () => {
    expect(CALL.durum).toBe('CAGRI')
    expect(typeof CALL.sonKararMs).toBe('number')
  })
  it('one ms before: keys · instruction · CALL OPEN; at the ms: the line, no keys, no instruction, WAITING on badge and book row', () => {
    const end = CALL.sonKararMs!
    const before = draw(end - 1)
    expect(before).toContain('data-p18-keys')
    expect(before).not.toContain('data-p18-closed')
    expect(before).toContain(EN.t('p18.secTalimat'))
    expect(before).toContain(EN.t('p18.cagriAcik'))
    const at = draw(end)
    expect(at).not.toContain('data-p18-keys')
    expect(at).toContain('data-p18-closed')
    expect(at).not.toContain(EN.t('p18.secTalimat'))
    expect(at).not.toContain(EN.t('p18.cagriAcik'))
    expect(at).toContain(EN.t('durum.bekliyor'))
    // the 409 opens the same line before the clock
    expect(draw(end - 30_000, { closedW: CALL.W })).toContain('data-p18-closed')
  })
  it('the pure gate and words: CALL only; no end → open; badge and book row follow it', () => {
    const end = CALL.sonKararMs!
    const win: ActiveCard = { ...CALL, durum: 'PENCERE' }
    expect([callClosed(CALL, null, end - 1), callClosed(CALL, null, end), callClosed(CALL, CALL.W, end - 30_000), callClosed(win, null, end + HOUR), callClosed({ ...CALL, sonKararMs: null }, null, end + HOUR)]).toEqual([false, true, true, false, false])
    expect(badgeOf('CAGRI', EN, true)).toEqual({ text: EN.t('durum.bekliyor'), role: 'soluk', dot: false })
    expect(badgeOf('CAGRI', EN, false)).toEqual({ text: EN.t('p18.cagriAcik'), role: 'amber', dot: true })
    expect(badgeOf('PENCERE', EN, true)?.text).toBe(EN.t('p18.pencereSuruyor'))
    const row = { W: CALL.W, sym: CALL.sym, durum: 'CAGRI' as const, okuma: null, secim: null, isabet: null, voidNeden: null }
    expect(bookText(row, EN, true)).toEqual({ text: EN.t('durum.bekliyor'), role: 'soluk' })
    expect(bookText(row, EN, false)).toEqual({ text: EN.t('p18.cagriAcik'), role: 'amber' })
  })
})

describe('K3b P18 · X347 spoken countdown · issue 454 heading role', () => {
  it('X347 (iOS SKM3Bicim.kalanSesli): the call countdown carries the unabbreviated spoken time beside the visible m:ss', () => {
    const end = CALL.sonKararMs!
    const h = draw(end - 125_000)
    const m = /data-p18-countdown="true" aria-label="([^"]+)">([^<]+)</.exec(h)
    expect(m, 'countdown with aria-label').not.toBeNull()
    expect(m![1]).toBe(leftSpoken(125, 'en'))
    expect(m![1]).toBe('2 minutes, 5 seconds')
    expect(m![2]).toBe(leftText(125, 'en'))
    expect(m![2]).toBe('2:05')
  })
  it('issue 454 (iOS SKKarneBasligi .isHeader): «Delta round» and its two table titles are headings, in body text', () => {
    setLang('en')
    const h = renderToStaticMarkup(createElement(P18ScorecardView, { scorecard: SRV.scenes.find((s) => s.ad === 'cagri')!.karne as Record<string, unknown>, open: true, w: EN }))
    expect(h).toMatch(new RegExp(`role="heading" aria-level="3"><span class="min-w-0 break-words text-xs text-fg">${EN.t('p18.karne.baslik')}</span>`))
    for (const k of ['p18.defter.okuma', 'p18.defter.piyasa']) expect(h, k).toContain(`<span class="break-words pt-1 text-xs text-fg" role="heading" aria-level="4">${EN.t(k)}</span>`)
  })
})

// ── K4 the Train clock ───────────────────────────────────────────────────────────────────────────────────────────────
describe('K4 the Train clock = the server wall instant (epochMs − saatOfsetMs)', () => {
  it('/sk/time: `saatOfsetMs` read when sent, 0 when absent (an older server)', () => {
    expect(parseServerTime({ iso: 'x', epochMs: T0 + HOUR, saatOfsetMs: HOUR })).toEqual({ iso: 'x', epochMs: T0 + HOUR, saatOfsetMs: HOUR })
    const old = parseServerTime({ iso: 'x', epochMs: T0 })!
    expect(old.saatOfsetMs).toBe(0)
    expect(wallEpochMs(old)).toBe(T0)
  })
  for (const X of [HOUR, -HOUR]) {
    it(`a presenter offset of ${X > 0 ? '+' : '−'}1 h: the gate shuts at the server's wall ms, not the shifted one`, () => {
      // the device clock is 7 s behind the server's wall clock; the round trip is 200 ms (the server read at its middle).
      const SKEW = 7_000
      const device = T0
      vi.useFakeTimers()
      vi.setSystemTime(device)
      const answer: ServerTime = { iso: 'x', epochMs: device + SKEW + X, saatOfsetMs: X }
      const sentAt = device - 100
      const receivedAt = device + 100
      // the game clock keeps the offset (Train never reads it) · the Train clock drops it
      expect(Math.round(offsetFrom(answer, sentAt, receivedAt))).toBe(SKEW + X)
      expect(Math.round(wallOffsetFrom(answer, sentAt, receivedAt))).toBe(SKEW)
      setTrainOffset(denoised(wallOffsetFrom(answer, sentAt, receivedAt)))
      expect(trainOffset()).toBe(SKEW)
      expect(trainNow()).toBe(device + SKEW)
      // the server's wall `sonKararMs` = the Train clock now: shut; one ms later: open — on the drawn P03 card, its own clock
      setLang('en')
      expect(p03(p03Round(device + SKEW))).not.toContain('data-p03-go')
      expect(p03(p03Round(device + SKEW + 1))).toContain('data-p03-go')
      // the shifted clock would be off by the whole offset: at X > 0 it shuts an hour early, at X < 0 it stays an hour late
      expect(windowShut(device + SKEW + 1, device + SKEW + X)).toBe(X > 0)
    })
  }
  it('noise: a wall offset under OFFSET_NOISE_MS is the round trip (0); the sync wires every answer into the Train clock', () => {
    expect([denoised(OFFSET_NOISE_MS - 1), denoised(OFFSET_NOISE_MS), denoised(-OFFSET_NOISE_MS)]).toEqual([0, OFFSET_NOISE_MS, -OFFSET_NOISE_MS])
    const sync = read('src/api/sync.ts')
    expect(sync).toContain('setTrainOffset(denoised(wallOffsetFrom(r.data, sentAt, receivedAt)))')
    expect(read('src/core/clock.ts')).toMatch(/export const trainNow = \(\) => Date\.now\(\) \+ trainOffsetMs/)
    // the Train second clock (P03 · P16 · P18 · P09 …) reads it, not the device clock
    const parts = read('src/screens/train/patterns/BreakoutParts.tsx')
    expect(parts).toContain('useState(() => trainNow())')
    expect(parts).toContain('setInterval(() => setNow(trainNow()), 1000)')
  })
})
