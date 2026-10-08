import { apiGet, apiPost, inData, type Parse } from './client'

// The player's progress as the game server keeps it: the daily streak and its gold, the quests, the one guide with its
// trial replay, the daily cutoff records and the player's own place on today's boards. Types follow the server's own
// return statements (Server `origin/sk` 24b2d3c7; file and function beside each type). Every one of these needs a
// signed-in player: without a session the client does not ask (api/client.ts), and a closed surface is 404 ('closed').
// A parser keeps only what the contract promises and answers null for anything else, so a changed server shows up as
// 'malformed', never as a made-up value.

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
// undefined = the field is not the contract; null = the server said null.
const strOrNull = (v: unknown): string | null | undefined => (v === null ? null : typeof v === 'string' ? v : undefined)
const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : (num(v) ?? undefined))
function list<T>(v: unknown, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null
  const out: T[] = []
  for (const x of v) {
    const parsed = item(x)
    if (parsed == null) return null
    out.push(parsed)
  }
  return out
}

// ── streak ──────────────────────────────────────────────────────────────────

// features/sk-ilerleme/seri.service.ts SeriTasi
export type StreakMilestone = { day: number; cosmeticId: string; badgeId: string; reachedAt: string | null }
const parseMilestone = (v: unknown): StreakMilestone | null => {
  const m = obj(v)
  const day = num(m?.day)
  const cosmeticId = str(m?.cosmeticId)
  const badgeId = str(m?.badgeId)
  const reachedAt = strOrNull(m?.reachedAt)
  return day != null && cosmeticId && badgeId && reachedAt !== undefined ? { day, cosmeticId, badgeId, reachedAt } : null
}

// One UTC day of LAST 28 DAYS · features/sk-ilerleme/gunler.rules.ts GunKaydi (Server sk-streak-gunler 9b4c0bcb).
// `kept` true = the server counted play that day (its day ledger, or the live counter's window) · false = the ledger
// covered the day and holds no row · null = not measured (the ledger did not exist yet): drawn as "—", never as missed.
export type StreakDay = { day: string; kept: boolean | null }
export const STREAK_DAYS = 28
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/
const parseDay = (v: unknown): StreakDay | null => {
  const d = obj(v)
  const day = str(d?.day)
  const kept = d?.kept === null ? null : bool(d?.kept)
  return day && DAY_KEY.test(day) && (d?.kept === null || kept != null) ? { day, kept } : null
}

// GET /sk/streak → SeriDurumu · seri.service.ts seriDurumu. Behind SK_STREAK_ENABLED.
// One counter (CH's currentStreak, UTC days, a broken streak reads 0). `goldToday` is what a claim pays once today
// counts; the gold is not added by playing, the player claims it (D3).
export type ServerStreak = {
  currentStreak: number
  todayCounted: boolean
  goldToday: number
  claimedToday: boolean
  // The server's UTC day, YYYY-MM-DD: the claim carries it back.
  claimDay: string
  milestones: StreakMilestone[]
  next: { day: number; cosmeticId: string; badgeId: string; daysLeft: number } | null
  // LAST 28 DAYS, oldest first, the last one `claimDay`. null: this server does not send them yet (before
  // sk-streak-gunler); the screen then draws no box.
  days: StreakDay[] | null
  // The UTC day the server's day ledger starts; null when it could not be measured.
  daysSince: string | null
  serverNow: string
}
export const parseStreak: Parse<ServerStreak> = (body) => {
  const b = obj(body)
  const currentStreak = num(b?.currentStreak)
  const todayCounted = bool(b?.todayCounted)
  const goldToday = num(b?.goldToday)
  const claimedToday = bool(b?.claimedToday)
  const claimDay = str(b?.claimDay)
  const milestones = list(b?.milestones, parseMilestone)
  const serverNow = str(b?.serverNow)
  const n = obj(b?.next)
  const next = n ? { day: num(n.day), cosmeticId: str(n.cosmeticId), badgeId: str(n.badgeId), daysLeft: num(n.daysLeft) } : null
  if (currentStreak == null || todayCounted == null || goldToday == null || claimedToday == null || !claimDay || !milestones || !serverNow) return null
  if (b?.next !== null && (next == null || next.day == null || !next.cosmeticId || !next.badgeId || next.daysLeft == null)) return null
  // Absent = an older server (null, no box drawn); present but not 28 well-formed days ending today = malformed.
  const days = b?.days === undefined ? null : list(b.days, parseDay)
  if (b?.days !== undefined && (days == null || days.length !== STREAK_DAYS || days[STREAK_DAYS - 1]!.day !== claimDay)) return null
  const daysSince = b?.daysSince === undefined ? null : strOrNull(b.daysSince)
  if (daysSince === undefined || (daysSince != null && !DAY_KEY.test(daysSince))) return null
  return {
    currentStreak,
    todayCounted,
    goldToday,
    claimedToday,
    claimDay,
    milestones,
    next: next ? { day: next.day!, cosmeticId: next.cosmeticId!, badgeId: next.badgeId!, daysLeft: next.daysLeft! } : null,
    days,
    daysSince,
    serverNow,
  }
}
export const fetchStreak = (signal?: AbortSignal) => apiGet('/sk/streak', parseStreak, { auth: true, signal })

// POST /sk/streak/claim { claimDay } → 201 SeriTalebi · seri.service.ts seriTalep
// 409: ACCOUNT_REQUIRED · CLAIM_DAY_CLOSED (the day turned) · NOT_PLAYED_TODAY · ALREADY_CLAIMED.
// `milestones` are the ones this claim landed (the only celebration); `balances` the wallet after it.
export type StreakClaim = {
  gold: number
  claimDay: string
  currentStreak: number
  milestones: StreakMilestone[]
  balances: { usdCents: number; gold: number; h2oCenti: number }
}
export const parseStreakClaim: Parse<StreakClaim> = (body) => {
  const b = obj(body)
  const gold = num(b?.gold)
  const claimDay = str(b?.claimDay)
  const currentStreak = num(b?.currentStreak)
  const milestones = list(b?.milestones, parseMilestone)
  const bal = obj(b?.balances)
  const usdCents = num(bal?.usdCents)
  const balGold = num(bal?.gold)
  const h2oCenti = num(bal?.h2oCenti)
  if (gold == null || !claimDay || currentStreak == null || !milestones || usdCents == null || balGold == null || h2oCenti == null) return null
  return { gold, claimDay, currentStreak, milestones, balances: { usdCents, gold: balGold, h2oCenti } }
}
export const postStreakClaim = (claimDay: string) => apiPost('/sk/streak/claim', { claimDay }, parseStreakClaim, { auth: true })

// ── the guide and its trial ─────────────────────────────────────────────────

// The trial keyboards the player still holds · features/sk-klavye/klavye.service.ts SkKeyboardDTO (the fields shown).
export type TrialKeyboard = { id: string; tier: string; plus: number; name: string; trialEndsAt: string | null }
const parseTrialKeyboard = (v: unknown): TrialKeyboard | null => {
  const k = obj(v)
  const id = str(k?.id)
  const tier = str(k?.tier)
  const plus = num(k?.plus)
  const name = str(k?.name)
  const trialEndsAt = strOrNull(k?.trialEndsAt)
  return id && tier && plus != null && name != null && trialEndsAt !== undefined ? { id, tier, plus, name, trialEndsAt } : null
}

type Unlock = { tier: string; plus: number; atMs: number }
const parseUnlock = (v: unknown): Unlock | null => {
  const u = obj(v)
  const tier = str(u?.tier)
  const plus = num(u?.plus)
  const atMs = num(u?.atMs)
  return tier && plus != null && atMs != null ? { tier, plus, atMs } : null
}

// features/sk-ilerleme/deneme.service.ts DenemeDurumu: the first 30 minutes on the server clock, and the daily
// replay (once a day in total, five minutes, one trial keyboard out at a time).
export type ServerTrial = {
  startedAt: string
  endsAt: string
  remainingMs: number
  ending: boolean
  ended: boolean
  unlocked: Unlock[]
  next: Unlock | null
  keyboards: TrialKeyboard[]
  replay: { allowedToday: boolean; tier: string | null; tiers: string[] }
}
const parseTrial = (v: unknown): ServerTrial | null => {
  const t = obj(v)
  const startedAt = str(t?.startedAt)
  const endsAt = str(t?.endsAt)
  const remainingMs = num(t?.remainingMs)
  const ending = bool(t?.ending)
  const ended = bool(t?.ended)
  const unlocked = list(t?.unlocked, parseUnlock)
  const next = t?.next === null ? null : parseUnlock(t?.next)
  const keyboards = list(t?.keyboards, parseTrialKeyboard)
  const r = obj(t?.replay)
  const allowedToday = bool(r?.allowedToday)
  const tier = strOrNull(r?.tier)
  const tiers = list(r?.tiers, str)
  if (!startedAt || !endsAt || remainingMs == null || ending == null || ended == null || !unlocked || !keyboards) return null
  if ((t?.next !== null && next == null) || allowedToday == null || tier === undefined || !tiers) return null
  return { startedAt, endsAt, remainingMs, ending, ended, unlocked, next, keyboards, replay: { allowedToday, tier, tiers } }
}

// features/sk-ilerleme/yol.service.ts YolAdimi. Title and body are the server's, in the request's language.
export type GuideStep = { id: string; title: string; body: string; route: string | null; current: boolean; replay: string | null }
const parseStep = (v: unknown): GuideStep | null => {
  const s = obj(v)
  const id = str(s?.id)
  const title = str(s?.title)
  const body = str(s?.body)
  const route = strOrNull(s?.route)
  const current = bool(s?.current)
  const replay = strOrNull(s?.replay)
  return id && title != null && body != null && route !== undefined && current != null && replay !== undefined ? { id, title, body, route, current, replay } : null
}

// A row of the full list: every step this server shows, in path order, done as the server counts it.
export type PathRow = GuideStep & { done: boolean }
const parsePathRow = (v: unknown): PathRow | null => {
  const step = parseStep(v)
  const done = bool(obj(v)?.done)
  return step && done != null ? { ...step, done } : null
}

// THE FIRST WEEK · gunler.rules.ts HaftaSatiri: the title in the request's language, `done` from the server's quest
// counters; null = a system this server keeps no counter for (Ranked, D8), drawn as "not counted".
export type WeekRow = { day: number; id: string; title: string; done: boolean | null }
const parseWeekRow = (v: unknown): WeekRow | null => {
  const w = obj(v)
  const day = num(w?.day)
  const id = str(w?.id)
  const title = str(w?.title)
  const done = w?.done === null ? null : bool(w?.done)
  return day != null && id && title && (w?.done === null || done != null) ? { day, id, title, done } : null
}

// GET /sk/path → YolDurumu · yol.service.ts yolDurumu. Behind SK_GUIDE_ENABLED.
// `steps`: at most three unfinished steps of the modules this server has open, the first one `current`;
// `progress` counts all of them (GUIDE n/N). `trial` is null until the trial started (or while SK_TRIAL_ENABLED is off).
// `all` and `week` (sk-streak-gunler): null while this server does not send them yet.
export type ServerGuide = {
  trial: ServerTrial | null
  steps: GuideStep[]
  all: PathRow[] | null
  progress: { done: number; total: number }
  week: WeekRow[] | null
  tutorials: string[]
  serverNow: string
}
export const parseGuide: Parse<ServerGuide> = (body) => {
  const b = obj(body)
  const trial = b?.trial === null ? null : parseTrial(b?.trial)
  const steps = list(b?.steps, parseStep)
  const p = obj(b?.progress)
  const done = num(p?.done)
  const total = num(p?.total)
  const tutorials = list(b?.tutorials, (x) => str(obj(x)?.id))
  const serverNow = str(b?.serverNow)
  if ((b?.trial !== null && trial == null) || !steps || done == null || total == null || !tutorials || !serverNow) return null
  // Absent = an older server; present but broken (or a full list that disagrees with the count) = malformed.
  const all = b?.all === undefined ? null : list(b.all, parsePathRow)
  if (b?.all !== undefined && (all == null || all.length !== total)) return null
  const week = b?.week === undefined ? null : list(b.week, parseWeekRow)
  if (b?.week !== undefined && week == null) return null
  return { trial, steps, all, progress: { done, total }, week, tutorials, serverNow }
}
export const fetchGuide = (signal?: AbortSignal) => apiGet('/sk/path', parseGuide, { auth: true, signal })

// POST /sk/trial/replay { tier } → 201 { keyboard, replayDay } · deneme.service.ts denemeReplay
// 400 UNKNOWN_TIER · 409 ACCOUNT_REQUIRED · TRIAL_NOT_STARTED · TRIAL_BUSY · REPLAY_USED.
export type TrialReplay = { keyboard: TrialKeyboard; replayDay: string }
export const parseTrialReplay: Parse<TrialReplay> = (body) => {
  const b = obj(body)
  const keyboard = parseTrialKeyboard(b?.keyboard)
  const replayDay = str(b?.replayDay)
  return keyboard && replayDay ? { keyboard, replayDay } : null
}
export const postTrialReplay = (tier: string) => apiPost('/sk/trial/replay', { tier }, parseTrialReplay, { auth: true })

// ── quests (CH's quest list; the SK quests are its `sk.` rows) ───────────────

// GET /quests/home → { data: QuestHomeResult } · features/quest/quest.service.ts getQuestHome (+ sk-ilerleme/gorev.service.ts
// skGorevleri). Title and line in the request's language; `route` only on SK rows.
export type ServerQuest = {
  code: string
  title: string
  line: string | null
  target: number
  progress: number
  completed: boolean
  claimed: boolean
  rewardGold: number
  cadence: 'DAILY' | 'ONCE' | null
  route: string | null
}
export const SK_QUEST_PREFIX = 'sk.'
const parseQuest = (v: unknown): ServerQuest | null => {
  const q = obj(v)
  const code = str(q?.code)
  const title = str(q?.title)
  const line = strOrNull(q?.line)
  const target = num(q?.target)
  const progress = num(q?.progress)
  const completed = bool(q?.completed)
  const claimed = bool(q?.claimed)
  const rewardGold = num(q?.rewardGold)
  const cadence = q?.cadence === undefined ? null : q.cadence === 'DAILY' || q.cadence === 'ONCE' ? q.cadence : undefined
  const route = q?.route === undefined ? null : strOrNull(q.route)
  if (!code || title == null || line === undefined || target == null || progress == null || completed == null || claimed == null || rewardGold == null) return null
  if (cadence === undefined || route === undefined) return null
  return { code, title, line, target, progress, completed, claimed, rewardGold, cadence, route }
}
export type QuestHome = { available: boolean; serverNow: string; quests: ServerQuest[] }
export const parseQuestHome: Parse<QuestHome> = inData((data) => {
  const d = obj(data)
  const available = bool(d?.available)
  const serverNow = str(d?.serverNow)
  const quests = d?.quests === undefined ? [] : list(d?.quests, parseQuest)
  return available != null && serverNow && quests ? { available, serverNow, quests } : null
})
export const fetchQuestHome = (signal?: AbortSignal) => apiGet('/quests/home', parseQuestHome, { auth: true, signal })

// POST /quests/claim { code } → { data: QuestClaimResult } · quest.service.ts claimQuest → gorev.service.ts skGorevOdulu
// (once in a lifetime; 400 'not completed yet', 404 for a quest this server does not show, 409 ACCOUNT_REQUIRED).
export type QuestClaim = { claimed: boolean; alreadyClaimed: boolean; gold: number | null }
export const parseQuestClaim: Parse<QuestClaim> = inData((data) => {
  const d = obj(data)
  const claimed = bool(d?.claimed)
  const already = d?.alreadyClaimed === undefined ? false : bool(d.alreadyClaimed)
  const reward = d?.reward === undefined ? null : obj(d.reward)
  const gold = reward ? num(reward.gold) : null
  if (claimed == null || already == null || (d?.reward !== undefined && gold == null)) return null
  return { claimed, alreadyClaimed: already, gold }
})
export const postQuestClaim = (code: string) => apiPost('/quests/claim', { code }, parseQuestClaim, { auth: true })

// ── cutoff and the player's own place ───────────────────────────────────────

// The reward one of the player's lanes paid at a cutoff · features/sk-kesim/kesim.rules.ts RewardLine.
// `key` is in key units (1 KEYS = KEY_PER_KEYS); `label` is the server's English lane name.
export type CutoffLine = { lane: string; label: string; rank: number | null; value: number | null; key: number; h2o: number; gold: number; share: number | null }
const parseLine = (v: unknown): CutoffLine | null => {
  const l = obj(v)
  const lane = str(l?.lane)
  const label = str(l?.label)
  const rank = numOrNull(l?.rank)
  const value = numOrNull(l?.value)
  const key = num(l?.key)
  const h2o = num(l?.h2o)
  const gold = num(l?.gold)
  const share = numOrNull(l?.share)
  if (!lane || label == null || rank === undefined || value === undefined || key == null || h2o == null || gold == null || share === undefined) return null
  return { lane, label, rank, value, key, h2o, gold, share }
}

// One cutoff record of the player · features/sk-kesim/kesim.service.ts kesimDto. Paid once by the server (ledger
// `mutationId`, `paidAt`); `digest` is the record's sha256 and the server's Ed25519 signature covers `sk-cutoff:<digest>`
// (all three signature fields null when the server has no signing key; the payment still happened).
export type CutoffRecord = {
  windowStart: string
  cutoffAt: string
  scheduled: boolean
  lines: CutoffLine[]
  rentKeyUnits: number
  shieldKeyUnits: number
  totalKeyUnits: number
  keys: number
  h2o: number
  goldPaid: number
  solUsd: number | null
  summary: string
  digest: string
  signature: string | null
  signatureKeyId: string | null
  signatureVersion: string | null
  mutationId: string | null
  paidAt: string | null
  // Only on GET /sk/cutoff/:windowStart: the text the signature covers.
  canon: string | null
}
// BigInt strings on the wire; key units stay far below 2^53 (21,000,000 KEYS × 1e6).
const units = (v: unknown): number | null => (typeof v === 'string' && /^-?\d+$/.test(v) ? Number(v) : null)
export const parseCutoffRecord = (v: unknown): CutoffRecord | null => {
  const r = obj(v)
  const windowStart = str(r?.windowStart)
  const cutoffAt = str(r?.cutoffAt)
  const scheduled = bool(r?.scheduled)
  const lines = list(r?.lines, parseLine)
  const rentKeyUnits = units(r?.rentKeyUnits)
  const shieldKeyUnits = units(r?.shieldKeyUnits)
  const totalKeyUnits = units(r?.totalKeyUnits)
  const keys = num(r?.keys)
  const h2o = num(r?.h2o)
  const goldPaid = num(r?.goldPaid)
  const solUsd = numOrNull(r?.solUsd)
  const summary = str(r?.summary)
  const digest = str(r?.digest)
  const nullable = (['signature', 'signatureKeyId', 'signatureVersion', 'mutationId', 'paidAt'] as const).map((k) => strOrNull(r?.[k]))
  const canon = r?.canon === undefined ? null : strOrNull(r.canon)
  if (!windowStart || !cutoffAt || scheduled == null || !lines || rentKeyUnits == null || shieldKeyUnits == null || totalKeyUnits == null) return null
  if (keys == null || h2o == null || goldPaid == null || solUsd === undefined || summary == null || !digest || nullable.some((x) => x === undefined) || canon === undefined) return null
  const [signature, signatureKeyId, signatureVersion, mutationId, paidAt] = nullable as Array<string | null>
  return {
    windowStart, cutoffAt, scheduled, lines, rentKeyUnits, shieldKeyUnits, totalKeyUnits, keys, h2o, goldPaid, solUsd, summary, digest,
    signature, signatureKeyId, signatureVersion, mutationId, paidAt, canon,
  }
}

// GET /sk/cutoff/history?cursor&limit → { records, nextCursor } · kesim.service.ts kesimGecmisi (newest first)
export type CutoffHistory = { records: CutoffRecord[]; nextCursor: string | null }
export const parseCutoffHistory: Parse<CutoffHistory> = (body) => {
  const b = obj(body)
  const records = list(b?.records, parseCutoffRecord)
  const nextCursor = strOrNull(b?.nextCursor)
  return records && nextCursor !== undefined ? { records, nextCursor } : null
}
export const fetchCutoffHistory = (limit = 20, signal?: AbortSignal) =>
  apiGet(`/sk/cutoff/history?limit=${Math.max(1, Math.min(50, Math.round(limit)))}`, parseCutoffHistory, { auth: true, signal })

// GET /sk/cutoff/:windowStart → one record + canon · kesim.service.ts kesimKaydi (404 CUTOFF_NOT_FOUND)
export const parseCutoffOne: Parse<CutoffRecord> = (body) => {
  const r = parseCutoffRecord(body)
  return r && r.canon != null ? r : null
}
export const fetchCutoffRecord = (windowStart: string, signal?: AbortSignal) =>
  apiGet(`/sk/cutoff/${encodeURIComponent(windowStart)}`, parseCutoffOne, { auth: true, signal })

// The player's place on one of today's lanes, with the reward that place would pay if the cutoff were now
// (`preview.key` in key units) · kesim.service.ts BenimKulvarim. `players` is how many the server ranked there.
export type MyLane = { lane: string; label: string; rank: number | null; score: number | null; players: number; preview: { key: number; h2o: number; gold: number } }
type Pool = { key: number; h2o: number; gold: number }
const parsePool = (v: unknown): Pool | null => {
  const p = obj(v)
  const key = num(p?.key)
  const h2o = num(p?.h2o)
  const gold = num(p?.gold)
  return key != null && h2o != null && gold != null ? { key, h2o, gold } : null
}
const parseMyLane = (v: unknown): MyLane | null => {
  const l = obj(v)
  const lane = str(l?.lane)
  const label = str(l?.label)
  const rank = numOrNull(l?.rank)
  const score = numOrNull(l?.score)
  const players = num(l?.players)
  const preview = parsePool(l?.preview)
  return lane && label != null && rank !== undefined && score !== undefined && players != null && preview ? { lane, label, rank, score, players, preview } : null
}

// GET /sk/boards/me → { windowStart, cutoffAt, lanes, notInstalled } · kesim.service.ts benimBoardlarim. Behind SK_CUTOFF_ENABLED.
export type MyBoards = { windowStart: string; cutoffAt: string; lanes: MyLane[]; notInstalled: string[] }
export const parseMyBoards: Parse<MyBoards> = (body) => {
  const b = obj(body)
  const windowStart = str(b?.windowStart)
  const cutoffAt = str(b?.cutoffAt)
  const lanes = list(b?.lanes, parseMyLane)
  const notInstalled = list(b?.notInstalled, str)
  return windowStart && cutoffAt && lanes && notInstalled ? { windowStart, cutoffAt, lanes, notInstalled } : null
}
export const fetchMyBoards = (signal?: AbortSignal) => apiGet('/sk/boards/me', parseMyBoards, { auth: true, signal })

// GET /sk/cutoff/next → kesim.service.ts sonrakiKesim: the next cutoff moment on the server clock, each lane's pool and
// the player's preview, whether the one-time KEYS rent is still due, the newest record's window, and the source trail codes.
export type NextCutoff = {
  nextCutoffAt: string
  windowStart: string
  remainingMs: number
  closesWeek: boolean
  closesMonth: boolean
  lanes: Array<MyLane & { pool: Pool }>
  notInstalled: string[]
  rentDue: boolean
  lastCutoffAt: string | null
  kaynakIzi: Record<string, string>
}
export const parseNextCutoff: Parse<NextCutoff> = (body) => {
  const b = obj(body)
  const nextCutoffAt = str(b?.nextCutoffAt)
  const windowStart = str(b?.windowStart)
  const remainingMs = num(b?.remainingMs)
  const closesWeek = bool(b?.closesWeek)
  const closesMonth = bool(b?.closesMonth)
  const lanes = list(b?.lanes, (v) => {
    const lane = parseMyLane(v)
    const pool = parsePool(obj(v)?.pool)
    return lane && pool ? { ...lane, pool } : null
  })
  const notInstalled = list(b?.notInstalled, str)
  const rentDue = bool(b?.rentDue)
  const lastCutoffAt = strOrNull(b?.lastCutoffAt)
  const iz = obj(b?.kaynakIzi)
  const kaynakIzi: Record<string, string> = {}
  for (const [k, v] of Object.entries(iz ?? {})) if (typeof v === 'string') kaynakIzi[k] = v
  if (!nextCutoffAt || !windowStart || remainingMs == null || closesWeek == null || closesMonth == null || !lanes || !notInstalled) return null
  if (rentDue == null || lastCutoffAt === undefined || !iz) return null
  return { nextCutoffAt, windowStart, remainingMs, closesWeek, closesMonth, lanes, notInstalled, rentDue, lastCutoffAt, kaynakIzi }
}
export const fetchNextCutoff = (signal?: AbortSignal) => apiGet('/sk/cutoff/next', parseNextCutoff, { auth: true, signal })

