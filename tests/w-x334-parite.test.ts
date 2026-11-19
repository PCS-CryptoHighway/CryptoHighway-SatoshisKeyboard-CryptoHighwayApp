// X334 — web twins of iOS X252 (badge = the state of the number on screen, KARAR 97 Ek 1) · X302 (P07 CONNECTING before
// the first book) · X275 (the strip counts the round the player is in; the P07 card number follows the same rule).
// The cases are iOS's own: sk_p08_pozisyon_probe D12 (727bfc7a), SKKalipLikidite / SKKalipIkili `rozetDurumu`,
// SKP07Saf.bekleme `baglaniyor:`, SKTrainRolSunum.turSirasi / karneTurNo (566bc9b7). iOS is read with `git show`
// (SK_IOS_DIR) only for the connect limit's number.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { StatusBadge } from '../src/components/layout/StatusBadge'
import { karneTurNo, turSirasi } from '../src/screens/train/parts'
import { CONNECT_MS, p07Badge, waitReason } from '../src/screens/train/patterns/liquidity/sunum'
import { p08Badge } from '../src/screens/train/patterns/liquidation/sunum'
import { p10Badge } from '../src/screens/train/patterns/BinaryParts'

const IOS = process.env.SK_IOS_DIR
const REF = process.env.SK_IOS_X334_REF ?? '727bfc7a'
afterAll(() => setLang('en'))

describe('X275 · turSirasi / karneTurNo (iOS SKTrainRolSunum, 566bc9b7)', () => {
  it('the round the player is in: finished + 1 while one runs (ACIK or BEKLIYOR alike), never past the target', () => {
    expect(turSirasi(2, true, 5)).toBe(3)
    expect(turSirasi(2, false, 5)).toBe(2)
    // 539 D2: «ROUND 6 / 5» never.
    expect(turSirasi(5, true, 5)).toBe(5)
    expect(turSirasi(0, true, null)).toBe(1)
    expect(turSirasi(-1, false, 5)).toBe(0)
  })
  it('the card number = KAPANDI rounds up to and including it; a VOID in between does not shift it', () => {
    // seqs 1 KAPANDI · 2 VOID · 3 KAPANDI → the third seq is card 2 (round.seq would say 3).
    expect(karneTurNo([1, 3], 3, 5)).toBe(2)
    expect(karneTurNo([1, 3], 1, 5)).toBe(1)
    expect(karneTurNo([1, 2, 3, 4, 5, 6], 6, 5)).toBe(5)
  })
})

describe('X302 · P07 CONNECTING before the first book (iOS SKP07Saf.bekleme baglaniyor:, 727bfc7a)', () => {
  const order = ['QUICKUSDT', 'BTCUSDT', 'ATOMUSDT']
  const ladder = [0.01, 0.1, 1]
  it('a missing book waits CONNECTING before the first answer, OFFLINE after; all books → the guess rule', () => {
    expect(waitReason(order, {}, new Set(), ladder, true)).toBe('connecting')
    expect(waitReason(order, {}, new Set(), ladder, false)).toBe('offline')
    expect(waitReason(order, {}, new Set(order), ladder, true)).toBe('missingGuess')
    expect(waitReason([], {}, new Set(), ladder, true)).toBe('offline')
  })
  it('the round wires it: no first answer within CONNECT_MS → OFFLINE; a request that cannot go out → OFFLINE; failure → OFFLINE', () => {
    const src = readFileSync(resolve(import.meta.dirname, '../src/screens/train/patterns/Liquidity.tsx'), 'utf8')
    expect(src).toContain('const limit = window.setTimeout(() => setBook((b) => b ?? BOOK_OFFLINE), CONNECT_MS)')
    expect(src).toContain('window.clearTimeout(limit)')
    expect(src).toMatch(/if \(guessStage && lockAt == null && !open\) setBook\(\(b\) => b \?\? BOOK_OFFLINE\)/)
    expect(src).toMatch(/setPreview\(null\)\n\s+setBook\(BOOK_OFFLINE\)/)
    expect(src).toContain('const connecting = guessStage && preview == null && book == null')
  })
  it('the connect limit is iOS SKTerminalTazelik.baglanmaMs', () => {
    expect(CONNECT_MS).toBe(8_000)
    if (!IOS) return console.warn('NOT MEASURED: SK_IOS_DIR unset, iOS baglanmaMs not read')
    const src = execFileSync('git', ['-C', IOS, 'show', `${REF}:CryptoHighway/SK/Cekirdek/SKTerminalTazelik.swift`], { encoding: 'utf8' })
    expect(src).toContain(`public static let baglanmaMs = ${CONNECT_MS.toLocaleString('en').replace(',', '_')}`)
  })
})

describe('X252 · the badge tells the state of the number on screen (KARAR 97 Ek 1)', () => {
  it('P07: no round on screen → no word; guessing → the book, CONNECTING before the answer; after the lock a live book is LAST TRADE', () => {
    expect(p07Badge({ roundOn: false, guessing: true, book: 'live', previewShown: true })).toBeNull()
    expect(p07Badge({ roundOn: true, guessing: true, book: null, previewShown: false })).toBe('connecting')
    expect(p07Badge({ roundOn: true, guessing: true, book: 'live', previewShown: true })).toBe('live')
    expect(p07Badge({ roundOn: true, guessing: true, book: 'offline', previewShown: false })).toBe('offline')
    expect(p07Badge({ roundOn: true, guessing: false, book: 'live', previewShown: true })).toBe('lastTrade')
    expect(p07Badge({ roundOn: true, guessing: false, book: 'offline', previewShown: true })).toBe('offline')
    expect(p07Badge({ roundOn: true, guessing: false, book: 'live', previewShown: false })).toBe('live')
  })
  it('P10: OFFLINE first · a pair with the number on screen → LAST TRADE · on its way → CONNECTING · no pair → no word', () => {
    expect(p10Badge(true, 'BTC', 'ETH', { BTC: 1 })).toBe('offline')
    expect(p10Badge(false, 'BTC', 'ETH', { BTC: 1 })).toBe('lastTrade')
    expect(p10Badge(false, 'BTC', 'ETH', { ETH: 1 })).toBe('lastTrade')
    expect(p10Badge(false, 'BTC', 'ETH', {})).toBe('connecting')
    expect(p10Badge(false, null, 'ETH', {})).toBeNull()
    expect(p10Badge(false, 'BTC', 'BTC', { BTC: 1 })).toBeNull()
  })
  it('P08 = iOS probe D12: never null; position → perp fields (a failed read → OFFLINE); no position → the preview snapshot', () => {
    const live = { markFiyat: 1, sonIslem: 1, mesafe: 1, uyari: 'none', kzNetP1x: 0, ucretP1x: 0 } as unknown as Parameters<typeof p08Badge>[0]['g']
    const dead = { markFiyat: null, sonIslem: null, mesafe: null, uyari: null, kzNetP1x: null, ucretP1x: null } as unknown as Parameters<typeof p08Badge>[0]['g']
    const snap = { canli: { sonIslem: 1 } }
    const noPerp = { canli: null }
    const rz = (g: typeof live | null, matched: { canli: unknown } | null, previewFailed = false, requestable = true, readFailed = false) =>
      p08Badge({ g, readFailed, matched, previewFailed, requestable })
    expect([rz(live, null), rz(live, noPerp, true, false)]).toEqual(['live', 'live'])
    expect(rz(dead, snap)).toBe('offline')
    expect(rz(live, snap, false, true, true)).toBe('offline')
    expect([rz(null, snap), rz(null, snap, true)]).toEqual(['lastTrade', 'lastTrade'])
    expect(rz(null, noPerp)).toBe('offline')
    expect(rz(null, null, true)).toBe('offline')
    expect(rz(null, null, false, false)).toBe('offline')
    expect(rz(null, null)).toBe('connecting')
  })
  it('the badge draws CONNECTING muted with the MARKETS word (EN + TR), LAST TRADE without a pulse', () => {
    setLang('en')
    expect(renderToStaticMarkup(createElement(StatusBadge, { status: 'connecting' }))).toContain('data-feed-state="connecting">CONNECTING<')
    expect(renderToStaticMarkup(createElement(StatusBadge, { status: 'lastTrade' }))).not.toContain('animate-pulse')
    setLang('tr')
    expect(renderToStaticMarkup(createElement(StatusBadge, { status: 'connecting' }))).toContain('>BAĞLANIYOR<')
  })
})
