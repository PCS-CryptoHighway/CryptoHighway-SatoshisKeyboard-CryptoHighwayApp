import { apiGet, apiPost, inData, type ApiResult, type Parse } from './client'
import { CAMPAIGN_STATES, LESSON_KINDS, PATTERNS, PLAYER_STATES, ROUND_STATES } from './train-sozlesme'

// TRAIN on the web: the game server's lessons (iOS `IOS/CryptoHighway/SK/Train/SKTrainServisi.swift` +
// `SKTrainModelleri.swift`). Types after the server's own contract (Server `sk` f3655b9d,
// `src/features/sk-train/train.schema.ts`, `sinyal.service.ts` AcikSinyalDtoSemasi). Every call needs a player.
//   GET  /sk/train/home                 → today's lesson · paths · counters · masterclass
//   GET  /sk/train/yollar               → paths (the lesson list's filter names)
//   GET  /sk/train/dersler?yol=         → the published, playable lessons (filtered on the server)
//   GET  /sk/train/dersler/:id          → the lesson card + how it works + traced constants
//   POST /sk/train/dersler/:id/sefer    → open a campaign (idempotent: an open one comes back)
//   GET  /sk/train/sefer/:id            → the campaign: ledger, balance, scorecard, next evaluation time
//   POST /sk/train/sefer/:id/tur        → open a round (Idempotency-Key)
//   POST /sk/train/tur/:id/karar        → a decision inside an open round (P02 entry)
//   GET  /sk/train/sinyaller            → P02 open signal windows (marks the offer "seen": asked only on screen)
// Behind SK_TRAIN_ENABLED: off → a codeless 404 → `closed` (the honest closed state). The client computes nothing a
// player is paid or charged: fees, nets, stops and sizes are the server's numbers (KARAR 61).

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const int = (v: unknown): number | null => (Number.isSafeInteger(v) ? (v as number) : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
// A nullable field: null stays null; a wrong type is a broken answer (undefined).
function nullable<T>(v: unknown, read: (x: unknown) => T | null): T | null | undefined {
  if (v === null) return null
  const r = read(v)
  return r == null ? undefined : r
}
function list<T>(v: unknown, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const out: T[] = []
  for (const x of v) {
    const p = item(x)
    if (p == null) return null
    out.push(p)
  }
  return out
}
const oneOf = <T extends string>(values: readonly T[]) => (v: unknown): T | null => (typeof v === 'string' && (values as readonly string[]).includes(v) ? (v as T) : null)

// The enums are the Server's, generated (scripts/train-sozlesme-uret.mjs). A value this build doesn't know yet doesn't
// drop the answer (iOS SKHosgoruluSayim, RN X66): the card stays and says «—»; a value that isn't text is still malformed.
export { CAMPAIGN_STATES, LESSON_KINDS, PATTERNS, PLAYER_STATES, ROUND_STATES } from './train-sozlesme'
type Tolerant<T extends string> = T | (string & {})
export type Pattern = Tolerant<(typeof PATTERNS)[number]>
export type LessonKind = Tolerant<(typeof LESSON_KINDS)[number]>
export type PlayerState = Tolerant<(typeof PLAYER_STATES)[number]>
export type RoundState = Tolerant<(typeof ROUND_STATES)[number]>
export type CampaignState = Tolerant<(typeof CAMPAIGN_STATES)[number]>
const tolerant = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
export const knownPattern = (p: string): boolean => (PATTERNS as readonly string[]).includes(p)
// A round that has ended (Server `TERMINAL_TUR_DURUMLARI`): no way back out.
export const roundEnded = (s: RoundState) => s !== 'ACIK' && s !== 'BEKLIYOR'

// ── DersKartiDto · DersDetayDto ─────────────────────────────────────────────────────────────────────────────
export type LessonCard = {
  id: string
  title: string
  promise: string
  pattern: Pattern
  kind: LessonKind
  path: string | null
  length: { interval: string; rounds: number } | null
  traces: string[]
  playerState: PlayerState
  condition: string | null
}
export const parseLessonCard = (v: unknown): LessonCard | null => {
  const d = obj(v)
  const id = str(d?.id)
  const title = str(d?.baslik)
  const promise = str(d?.vaat)
  const pattern = tolerant(d?.kalip)
  const kind = tolerant(d?.tur)
  const path = nullable(d?.yol, str)
  const playerState = tolerant(d?.oyuncuDurumu)
  const condition = nullable(d?.kosul, str)
  const traces = list(d?.kaynakIzleri, str)
  const s = obj(d?.sure)
  const length = d?.sure === null ? null : s && str(s.aralik) && int(s.tur) != null && int(s.tur)! >= 1 ? { interval: s.aralik as string, rounds: s.tur as number } : undefined
  if (!id || !title || !promise || !pattern || !kind || path === undefined || !playerState || condition === undefined || !traces || length === undefined) return null
  return { id, title, promise, pattern, kind, path, length, traces, playerState, condition }
}
// resultSentences: the scorecard sentence TEMPLATES in the request's language (Blok 533 · KARAR 10; key = karne cumle[].anahtar).
export type LessonDetail = LessonCard & { howItWorks: string[]; constants: Record<string, { value: number | string | boolean; trace: string }>; resultSentences: Record<string, string> }
export const parseLessonDetail = (v: unknown): LessonDetail | null => {
  const card = parseLessonCard(v)
  const d = obj(v)
  const howItWorks = list(d?.nasilCalisir, str)
  const c = obj(d?.sabitler)
  // absent (an older Server) → no templates, no sentence drawn; present and not text → a broken answer
  const sentences = d?.sonucCumleleri === undefined ? {} : obj(d?.sonucCumleleri)
  if (!card || !howItWorks || !c || !sentences || !Object.values(sentences).every((x) => typeof x === 'string')) return null
  const constants: LessonDetail['constants'] = {}
  for (const [k, x] of Object.entries(c)) {
    const o = obj(x)
    const value = o?.deger
    const trace = str(o?.kaynakIzi)
    if (!(typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') || !trace) return null
    constants[k] = { value, trace }
  }
  return { ...card, howItWorks, constants, resultSentences: sentences as Record<string, string> }
}

// ── OdulDto · DolumDto · TurDto · SeferDto ──────────────────────────────────────────────────────────────────
export type Reward = { gold: number | null; badgeId: string | null; season: number | null }
const parseReward = (v: unknown): Reward | null => {
  const o = obj(v)
  const gold = nullable(o?.gold, int)
  const badgeId = nullable(o?.rozetId, str)
  const season = nullable(o?.sezon, int)
  return o && gold !== undefined && badgeId !== undefined && season !== undefined ? { gold, badgeId, season } : null
}
// Optional reward: absent → undefined (not drawn); present and broken → the answer is broken.
const optionalReward = (v: unknown): Reward | undefined | null => (v === undefined ? undefined : parseReward(v))

export type Fill = { at: string; price: string; amount: string; side: 'BUY' | 'SELL'; feeP1x: number; source: string }
const parseFill = (v: unknown): Fill | null => {
  const o = obj(v)
  const at = str(o?.zaman)
  const price = str(o?.fiyat)
  const amount = str(o?.adet)
  const side = oneOf(['BUY', 'SELL'] as const)(o?.yon)
  const feeP1x = int(o?.ucretP1x)
  const source = str(o?.kaynak)
  return at && price && amount && side && feeP1x != null && source ? { at, price, amount, side, feeP1x, source } : null
}

export type Round = {
  id: string
  seq: number
  pattern: Pattern
  state: RoundState
  symbol: string
  interval: string
  decision: Obj
  result: Obj | null
  netP1x: number | null
  feeP1x: number
  createdAt: string
  closedAt: string | null
  // The player's decision moment (TurDto.kararAni); null = none yet, absent on an older Server → null (P03 waiting time).
  decidedAt?: string | null
  fills: Fill[]
  visible: Obj | null
  reward?: Reward
}
export const parseRound = (v: unknown): Round | null => {
  const o = obj(v)
  const id = str(o?.id)
  const seq = int(o?.sira)
  const pattern = tolerant(o?.kalip)
  const state = tolerant(o?.durum)
  const symbol = str(o?.sembol)
  const interval = str(o?.aralik)
  const decision = obj(o?.karar)
  const result = nullable(o?.sonuc, obj)
  const netP1x = nullable(o?.netP1x, int)
  const feeP1x = int(o?.ucretP1x)
  const createdAt = str(o?.olusturuldu)
  const closedAt = nullable(o?.kapandi, str)
  const decidedAt = str(o?.kararAni) ?? null
  const fills = list(o?.dolumlar, parseFill)
  const visible = o?.gorunurDurum === undefined ? null : nullable(o?.gorunurDurum, obj)
  const reward = optionalReward(o?.odul)
  if (!id || seq == null || !pattern || !state || !symbol || !interval || !decision || result === undefined || netP1x === undefined || feeP1x == null || !createdAt || closedAt === undefined || !fills || visible === undefined || reward === null) return null
  return { id, seq, pattern, state, symbol, interval, decision, result, netP1x, feeP1x, createdAt, closedAt, decidedAt, fills, visible, ...(reward ? { reward } : {}) }
}

export type Campaign = {
  id: string
  lessonId: string
  state: CampaignState
  startP1x: number
  balanceP1x: number
  targetRounds: number | null
  roundsDone: number
  rounds: Round[]
  scorecard: Obj | null
  // Blok 533: the scorecard as it stands while the campaign runs (araKarne; null once it ends → `scorecard`)
  interimScorecard: Obj | null
  nextRoundAt: string | null
  // The campaign's opening moment (SeferDto.acildi); absent on an older answer → null (P03 waiting time, never a made-up start).
  openedAt?: string | null
  // The server's per-lesson watch fields (SeferDto p05Olcer · p03Izleme · p15Izleme · p16Izleme · p18Izleme), raw: each
  // pattern view reads its own through its generated reader (src/api/train/<kalip>.ts). Absent on an older Server → none.
  watch?: Partial<Record<(typeof WATCH_FIELDS)[number], unknown>>
  reward?: Reward
}
export const WATCH_FIELDS = ['p05Olcer', 'p03Izleme', 'p15Izleme', 'p16Izleme', 'p18Izleme'] as const
export const parseCampaign = (v: unknown): Campaign | null => {
  const o = obj(v)
  const id = str(o?.id)
  const lessonId = str(o?.dersId)
  const state = tolerant(o?.durum)
  const startP1x = int(o?.baslangicP1x)
  const balanceP1x = int(o?.bakiyeP1x)
  const targetRounds = nullable(o?.hedefTur, int)
  const roundsDone = int(o?.bitenTur)
  const rounds = list(o?.turlar, parseRound)
  const scorecard = nullable(o?.karne, obj)
  // an older Server without the field: no interim scorecard (never a broken answer)
  const interimScorecard = o?.araKarne === undefined ? null : nullable(o?.araKarne, obj)
  const nextRoundAt = nullable(o?.siradakiTur, str)
  const openedAt = str(o?.acildi) ?? null
  const reward = optionalReward(o?.odul)
  if (!id || !lessonId || !state || startP1x == null || balanceP1x == null || targetRounds === undefined || roundsDone == null || !rounds || scorecard === undefined || interimScorecard === undefined || nextRoundAt === undefined || reward === null) return null
  const watch = Object.fromEntries(WATCH_FIELDS.filter((k) => o![k] !== undefined).map((k) => [k, o![k]]))
  return { id, lessonId, state, startP1x, balanceP1x, targetRounds, roundsDone, rounds: [...rounds].sort((a, b) => a.seq - b.seq), scorecard, interimScorecard, nextRoundAt, openedAt, watch, ...(reward ? { reward } : {}) }
}

// ── YolDto · UstalikDto · HomeDto ───────────────────────────────────────────────────────────────────────────
export type Path = {
  id: string
  name: string
  order: number
  lessons: Array<{ id: string; playerState: PlayerState }>
  closing: string
  done: number
  published: number
  locked: boolean
  condition: string | null
  badge: { id: string; earned: boolean } | null
}
export const parsePath = (v: unknown): Path | null => {
  const o = obj(v)
  const id = str(o?.id)
  const name = str(o?.ad)
  const order = int(o?.sira)
  const lessons = list(o?.dersler, (x) => {
    const l = obj(x)
    const lid = str(l?.id)
    const ps = tolerant(l?.oyuncuDurumu)
    return lid && ps ? { id: lid, playerState: ps } : null
  })
  const closing = str(o?.kapanis)
  const done = int(o?.biten)
  const published = int(o?.yayindaki)
  const locked = bool(o?.kilitli)
  const condition = nullable(o?.kosul, str)
  const b = obj(o?.rozet)
  const badge = o?.rozet === null ? null : b && str(b.id) && bool(b.kazanildi) != null ? { id: b.id as string, earned: b.kazanildi as boolean } : undefined
  if (!id || !name || order == null || !lessons || !closing || done == null || published == null || locked == null || condition === undefined || badge === undefined) return null
  return { id, name, order, lessons, closing, done, published, locked, condition, badge }
}
export type Masterclass = { open: boolean; condition: string | null; published: number }
const parseMasterclass = (v: unknown): Masterclass | null => {
  const o = obj(v)
  const open = bool(o?.acik)
  const condition = nullable(o?.kosul, str)
  const published = int(o?.yayindakiDers)
  return open != null && condition !== undefined && published != null ? { open, condition, published } : null
}
export type TrainHome = {
  today: LessonCard | null
  paths: Path[]
  counters: { lessonsDone: number; scorecardAvg: number | null; dailyStreak: number }
  masterclass: Masterclass
  pulse: { scorecardsWaiting: number; openSignals: number }
}
export const parseHome: Parse<TrainHome> = inData((data) => {
  const d = obj(data)
  const today = nullable(d?.bugununDersi, parseLessonCard)
  const paths = list(d?.yollar, parsePath)
  const c = obj(d?.sayaclar)
  const lessonsDone = int(c?.bitenDers)
  const scorecardAvg = nullable(c?.karneOrtalamasi, num)
  const dailyStreak = int(c?.dailyStreak)
  const masterclass = parseMasterclass(d?.ustalik)
  const p = obj(d?.nabiz)
  const scorecardsWaiting = int(p?.bekleyenKarne)
  const openSignals = int(p?.acikSinyal)
  if (today === undefined || !paths || lessonsDone == null || scorecardAvg === undefined || dailyStreak == null || !masterclass || scorecardsWaiting == null || openSignals == null) return null
  return { today, paths: [...paths].sort((a, b) => a.order - b.order), counters: { lessonsDone, scorecardAvg, dailyStreak }, masterclass, pulse: { scorecardsWaiting, openSignals } }
})
export const parsePaths: Parse<{ paths: Path[]; masterclass: Masterclass }> = inData((data) => {
  const d = obj(data)
  const paths = list(d?.yollar, parsePath)
  const masterclass = parseMasterclass(d?.ustalik)
  return paths && masterclass ? { paths: [...paths].sort((a, b) => a.order - b.order), masterclass } : null
})
export const parseLessons: Parse<LessonCard[]> = inData((data) => list(data, parseLessonCard))

// ── P02 · AcikSinyalDto (GET /sinyaller) ───────────────────────────────────────────────────────────────────
export type P02Preview = { riskPct: number; riskP1x: number; sl: number; tp: number; amount: number; stopNetP1x: number; targetNetP1x: number; stopFeeP1x: number; leverage: number }
const parsePreview = (v: unknown): P02Preview | null => {
  const o = obj(v)
  const n = [o?.riskYuzde, o?.sl, o?.tp, o?.adet, o?.kaldiracKati].map(num)
  const p = [o?.riskP1x, o?.stopNetP1x, o?.hedefNetP1x, o?.stopUcretP1x].map(int)
  if (n.some((x) => x == null) || p.some((x) => x == null)) return null
  const [riskPct, sl, tp, amount, leverage] = n as number[]
  const [riskP1x, stopNetP1x, targetNetP1x, stopFeeP1x] = p as number[]
  return { riskPct: riskPct!, riskP1x: riskP1x!, sl: sl!, tp: tp!, amount: amount!, stopNetP1x: stopNetP1x!, targetNetP1x: targetNetP1x!, stopFeeP1x: stopFeeP1x!, leverage: leverage! }
}
export type Signal = { id: string; lessonId: string; symbol: string; interval: string; candleMs: number; side: 'LONG' | 'SHORT'; windowEnd: string; rule: Obj; createdAt: string }
const parseSignal = (v: unknown): Signal | null => {
  const o = obj(v)
  const id = str(o?.id)
  const lessonId = str(o?.dersId)
  const symbol = str(o?.sembol)
  const interval = str(o?.aralik)
  const candleMs = int(o?.mumMs)
  const side = oneOf(['LONG', 'SHORT'] as const)(o?.yon)
  const windowEnd = str(o?.pencereBitis)
  const rule = obj(o?.kural)
  const createdAt = str(o?.olusturuldu)
  return id && lessonId && symbol && interval && candleMs != null && side && windowEnd && rule && createdAt ? { id, lessonId, symbol, interval, candleMs, side, windowEnd, rule, createdAt } : null
}
export type PersonalTime = { measured: number; meanMs: number; medianMs: number }
const parsePersonalTime = (v: unknown): PersonalTime | null => {
  const o = obj(v)
  const measured = int(o?.olcum)
  const meanMs = num(o?.ortalamaMs)
  const medianMs = num(o?.medyanMs)
  return measured != null && meanMs != null && medianMs != null ? { measured, meanMs, medianMs } : null
}
export type OpenSignal = {
  round: Round
  signal: Signal
  personalEnd: string
  remainingMs: number
  cutoff: string
  balanceP1x: number
  live: { price: number; at: string } | null
  previews: P02Preview[] | null
  risk: { min: number; max: number; step: number; chips: number[]; last: number } | null
  cutoffOptions: Array<{ cutoff: string; multiplier: number; minutes: number }>
  measure: { n: number; needed: number | null }
  personalTime: PersonalTime | null
}
export const parseOpenSignal = (v: unknown): OpenSignal | null => {
  const o = obj(v)
  const round = parseRound(o?.tur)
  const signal = parseSignal(o?.sinyal)
  const personalEnd = str(o?.kisiselBitis)
  const remainingMs = num(o?.kalanMs)
  const cutoff = str(o?.kesme)
  const balanceP1x = int(o?.bakiyeP1x)
  const l = obj(o?.canli)
  const live = o?.canli === null ? null : l && num(l.fiyat) != null && str(l.zaman) ? { price: l.fiyat as number, at: l.zaman as string } : undefined
  const previews = o?.onizleme === null ? null : list(o?.onizleme, parsePreview) ?? undefined
  const r = obj(o?.risk)
  const chips = list(r?.cipler, num)
  const risk = o?.risk === null ? null : r && chips && [r.min, r.max, r.adim, r.son].every((x) => num(x) != null) ? { min: r.min as number, max: r.max as number, step: r.adim as number, chips, last: r.son as number } : undefined
  const cutoffOptions = list(o?.kesmeSecenekleri, (x) => {
    const k = obj(x)
    const c = str(k?.kesme)
    const m = num(k?.carpan)
    const min = int(k?.dakika)
    return c && m != null && min != null ? { cutoff: c, multiplier: m, minutes: min } : null
  })
  const m = obj(o?.olcum)
  const n = int(m?.n)
  const needed = nullable(m?.gereken, int)
  const personalTime = nullable(o?.kisiselSure, parsePersonalTime)
  if (!round || !signal || !personalEnd || remainingMs == null || !cutoff || balanceP1x == null || live === undefined || previews === undefined || risk === undefined || !cutoffOptions || n == null || needed === undefined || personalTime === undefined) return null
  return { round, signal, personalEnd, remainingMs, cutoff, balanceP1x, live, previews, risk, cutoffOptions, measure: { n, needed }, personalTime }
}
export const parseOpenSignals: Parse<OpenSignal[]> = inData((data) => list(data, parseOpenSignal))

// ── calls ───────────────────────────────────────────────────────────────────────────────────────────────────
const BASE = '/sk/train'
const seg = encodeURIComponent
export const fetchTrainHome = (signal?: AbortSignal) => apiGet(`${BASE}/home`, parseHome, { auth: true, signal })
export const fetchTrainPaths = (signal?: AbortSignal) => apiGet(`${BASE}/yollar`, parsePaths, { auth: true, signal })
export const lessonsPath = (path: string | null) => `${BASE}/dersler${path ? `?yol=${seg(path)}` : ''}`
export const fetchLessons = (path: string | null, signal?: AbortSignal) => apiGet(lessonsPath(path), parseLessons, { auth: true, signal })
export const fetchLesson = (id: string, signal?: AbortSignal) => apiGet(`${BASE}/dersler/${seg(id)}`, inData(parseLessonDetail), { auth: true, signal })
export const fetchCampaign = (id: string, signal?: AbortSignal) => apiGet(`${BASE}/sefer/${seg(id)}`, inData(parseCampaign), { auth: true, signal })
export const fetchOpenSignals = (signal?: AbortSignal) => apiGet(`${BASE}/sinyaller`, parseOpenSignals, { auth: true, signal })
export const postCampaign = (lessonId: string) => apiPost(`${BASE}/dersler/${seg(lessonId)}/sefer`, {}, inData(parseCampaign), { auth: true })
export const postRound = (campaignId: string, pattern: Pattern, decision: Obj, key: string) =>
  apiPost(`${BASE}/sefer/${seg(campaignId)}/tur`, { kalip: pattern, karar: decision }, inData(parseRound), { auth: true, headers: { 'Idempotency-Key': key } })
export const postDecision = (roundId: string, decision: Obj) => apiPost(`${BASE}/tur/${seg(roundId)}/karar`, { karar: decision }, inData(parseRound), { auth: true })
// The decision's server numbers before a round opens (Blok 528): the pattern's query, read by its pattern file's reader
// (src/api/train/<kalip>.ts, generated from the Server's Zod). One home for the path; the view only asks.
export const fetchPreview = <T>(campaignId: string, query: Readonly<Record<string, string | number>>, read: Parse<T>, signal?: AbortSignal) => {
  const q = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString()
  return apiGet(`${BASE}/sefer/${seg(campaignId)}/onizleme${q ? `?${q}` : ''}`, inData(read), { auth: true, signal })
}
// Server pattern `^[A-Za-z0-9_-]{8,64}$`.
export const newRoundKey = () => globalThis.crypto.randomUUID().replace(/-/g, '')

// ── the one line a failure says (iOS SKTrainHatasi.sinifla) ─────────────────────────────────────────────────
// X175: the 409 answers the server names, one table — each says its own catalogue line `train:hata.<KOD>` (EN + TR, pinned
// in tests/w-x175-istek-reddi.test.ts). An answer, never a lost request: no retry, the idempotency key is released.
//   MARKET_OFFLINE · LESSON_LOCKED (its condition first, parts.tsx) · WINDOW_CLOSED · ROUND_CLOSED · CAMPAIGN_CLOSED
//   BOX_CHANGED (P09, iOS .kutuDegisti) · PENCERE_ESKI (P10, iOS .pencereEski) · KART_ACIK · PENCERE_KULLANILDI (P18, iOS
//   .kartAcik · .pencereKullanildi). A 409 whose code is not here (and not one of the own-line codes below) → 'refused'.
export const HATA_409 = ['MARKET_OFFLINE', 'LESSON_LOCKED', 'WINDOW_CLOSED', 'ROUND_CLOSED', 'CAMPAIGN_CLOSED', 'BOX_CHANGED', 'PENCERE_ESKI', 'KART_ACIK', 'PENCERE_KULLANILDI'] as const
export type Hata409 = (typeof HATA_409)[number]
export const isHata409 = (c: string | null | undefined): c is Hata409 => c != null && (HATA_409 as readonly string[]).includes(c)
export type TrainFailure =
  | Hata409
  | 'INVALID_DECISION'
  | 'notReady'
  | 'notFound'
  | 'closed'
  | 'account'
  // X175 (iOS SKTrainHatasi.sinirli): 429 — the server limited the player; the request was not taken.
  | 'limited'
  // X175 (iOS SKTrainHatasi.istekReddi, KARAR 97): any other 4xx whose code is not named above (an unknown 409 too): the
  // server was REACHED and said no — an answer, never OFFLINE; the attempt is over (the idempotency key is released).
  | 'refused'
  // No answer · a timeout · 5xx · an answer that is not the contract (iOS `.ulasilamadi`): the only lost request.
  | 'offline'
export function trainFailure(r: Extract<ApiResult<unknown>, { ok: false }>): TrainFailure {
  const c = r.code
  if (r.status === 409 && isHata409(c)) return c
  if (r.status === 400 && c === 'INVALID_DECISION') return c
  if (r.status === 409 && c === 'LESSON_NOT_READY') return 'notReady'
  if (r.status === 404 && (c === 'LESSON_NOT_FOUND' || c === 'CAMPAIGN_NOT_FOUND' || c === 'ROUND_NOT_FOUND' || c === 'PREVIEW_NOT_FOUND')) return 'notFound'
  if (r.status === 404 && !c) return 'closed'
  if (r.reason === 'signed-out' || (r.status === 409 && c === 'ACCOUNT_REQUIRED') || (r.status === 403 && c === 'ACCOUNT_LINK_REQUIRED')) return 'account'
  if (r.status === 429) return 'limited'
  if (r.status != null && r.status >= 400 && r.status <= 499) return 'refused'
  return 'offline'
}
