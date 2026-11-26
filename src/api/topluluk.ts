import { apiGet, apiPost, type ApiResult, type Parse } from './client'

// W6 · the community surfaces, typed after the game server's own return statements (Server `origin/sk` 24b2d3c7; file
// and function beside each type): the keyboard's keeper, the design council, the weekly vote, the Hall of Champions,
// invites, item gifts and the ledger page. Every one needs a signed-in player (mounted after the authenticator in
// features/sk/sk.kimlikli.route.ts) and sits behind its own SK_* flag (404 while off). A parser keeps only what a
// screen draws and answers null for anything else, so a changed server shows up as 'malformed', never as a made-up
// value. Field names stay the server's own: one name, one meaning.

// ── shape helpers ───────────────────────────────────────────────────────────

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null)
// A field the server writes as `string | null`: undefined when it is neither.
const strOrNull = (v: unknown): string | null | undefined => (v === null ? null : typeof v === 'string' ? v : undefined)
const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : num(v) ?? undefined)
const oneOf = <T extends string>(v: unknown, values: readonly T[]): T | null => (typeof v === 'string' && (values as readonly string[]).includes(v) ? (v as T) : null)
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

// ── the keeper of Satoshi's Keyboard ────────────────────────────────────────

// GET /sk/legend → EfsaneGovdesi · features/sk-efsane/efsane.service.ts efsaneyiOku (BekciSatiri for each record row)
export type KeeperRow = { no: number; handle: string | null; since: string; until: string | null; daysHeld: number; how: string; palSerial: number | null; you: boolean }
// features/sk-efsane/efsane.rules.ts ClaimBlock: the first condition that stops a handoff.
export const CLAIM_BLOCKS = ['ALREADY_KEEPER', 'WALLET_REQUIRED', 'KEEPER_PROTECTED', 'NOT_PAL_OWNER', 'NO_KEYS'] as const
export type ClaimBlock = (typeof CLAIM_BLOCKS)[number]
export type Legend = {
  keeper: (KeeperRow & { protected: boolean; protectedUntil: string | null }) | null
  price: { keyUnits: number }
  shield: { maxKeyUnits: number }
  nextCutoffAt: string
  record: KeeperRow[]
  claim: {
    requirements: { pal: boolean; keys: boolean; shieldDown: boolean; wallet: boolean }
    block: ClaimBlock | null
    canClaim: boolean
    haveKeyUnits: number | null
    needKeyUnits: number
    // Why the throne cannot change hands for this player now, in both languages (efsane.service sebepMetni, KARAR 84).
    // An older Server sends only its English `reason`: then that sentence stands for both.
    reasonText: { en: string; tr: string } | null
  }
  // Whether KEYS and keyboards are in the game at all: without them the throne cannot change hands.
  sources: { keys: boolean; keyboards: boolean }
}
const parseKeeperRow = (v: unknown): KeeperRow | null => {
  const r = obj(v)
  const no = num(r?.no)
  const handle = strOrNull(r?.handle)
  const since = str(r?.since)
  const until = strOrNull(r?.until)
  const daysHeld = num(r?.daysHeld)
  const how = str(r?.how)
  const palSerial = numOrNull(r?.palSerial)
  const you = bool(r?.you)
  if (no == null || handle === undefined || since == null || until === undefined || daysHeld == null || how == null || palSerial === undefined || you == null) return null
  return { no, handle, since, until, daysHeld, how, palSerial, you }
}
// `claim.reasonText` {en, tr} | null; without the field (an older Server) its English `reason` stands for both.
// undefined = malformed.
function parseReasonText(text: unknown, reason: unknown): { en: string; tr: string } | null | undefined {
  if (text === null) return null
  if (text !== undefined) {
    const t = obj(text)
    return t && typeof t.en === 'string' && typeof t.tr === 'string' ? { en: t.en, tr: t.tr } : undefined
  }
  return typeof reason === 'string' ? { en: reason, tr: reason } : null
}
export const parseLegend: Parse<Legend> = (body) => {
  const b = obj(body)
  const k = obj(b?.keeper)
  const keeperRow = b?.keeper === null ? null : parseKeeperRow(b?.keeper)
  const isProtected = bool(k?.protected)
  const protectedUntil = strOrNull(k?.protectedUntil)
  const keyUnits = num(obj(b?.price)?.keyUnits)
  const maxKeyUnits = num(obj(b?.shield)?.maxKeyUnits)
  const nextCutoffAt = str(b?.nextCutoffAt)
  const record = list(b?.record, parseKeeperRow)
  const c = obj(b?.claim)
  const q = obj(c?.requirements)
  const pal = bool(q?.pal)
  const keys = bool(q?.keys)
  const shieldDown = bool(q?.shieldDown)
  const wallet = bool(q?.wallet)
  const block = c?.block === null ? null : oneOf(c?.block, CLAIM_BLOCKS)
  const canClaim = bool(c?.canClaim)
  const haveKeyUnits = numOrNull(c?.haveKeyUnits)
  const needKeyUnits = num(c?.needKeyUnits)
  const reasonText = parseReasonText(c?.reasonText, c?.reason)
  const s = obj(b?.sources)
  const keysSource = bool(s?.keys)
  const keyboards = bool(s?.keyboards)
  if (b?.keeper !== null && (keeperRow == null || isProtected == null || protectedUntil === undefined)) return null
  if (keyUnits == null || maxKeyUnits == null || nextCutoffAt == null || !record) return null
  if (pal == null || keys == null || shieldDown == null || wallet == null || (c?.block !== null && block == null)) return null
  if (canClaim == null || haveKeyUnits === undefined || needKeyUnits == null || keysSource == null || keyboards == null) return null
  if (reasonText === undefined) return null
  return {
    keeper: keeperRow ? { ...keeperRow, protected: isProtected!, protectedUntil: protectedUntil! } : null,
    price: { keyUnits },
    shield: { maxKeyUnits },
    nextCutoffAt,
    record,
    claim: { requirements: { pal, keys, shieldDown, wallet }, block, canClaim, haveKeyUnits, needKeyUnits, reasonText },
    sources: { keys: keysSource, keyboards },
  }
}

// POST /sk/legend/claim {keyboardId?} → 201 DevirSonucu · efsane.service.ts tahtiAl
// 409 NO_KEYS · WALLET_REQUIRED · KEEPER_PROTECTED · NOT_PAL_OWNER · ALREADY_KEEPER · ACCOUNT_REQUIRED
export type LegendClaim = { no: number; since: string; paidKeyUnits: number; palSerial: number; fromNo: number | null }
export const parseLegendClaim: Parse<LegendClaim> = (body) => {
  const b = obj(body)
  const no = num(b?.no)
  const since = str(b?.since)
  const paidKeyUnits = num(b?.paidKeyUnits)
  const palSerial = num(b?.palSerial)
  const fromNo = numOrNull(b?.fromNo)
  return no != null && since != null && paidKeyUnits != null && palSerial != null && fromNo !== undefined ? { no, since, paidKeyUnits, palSerial, fromNo } : null
}

// POST /sk/legend/shield → always 409 SHIELD_FROM_CRAFT_ONLY · efsane.service.ts kalkanIstegi: the shield is a rule,
// not a purchase (it comes only out of a Ranked reward at the cutoff). No answer of it is ever data.
const noBody: Parse<never> = () => null

// ── the design council ──────────────────────────────────────────────────────

// GET /sk/council → KonseyGovdesi · efsane.service.ts konseyiOku: always 21 seats, an empty one is `{seat, empty:true}`.
export type CouncilSeat = { seat: number; empty: true } | { seat: number; empty: false; handle: string | null; streak: number; you: boolean }
export type Council = {
  // false: Primal Ancient Legendary keyboards are not installed, every seat is empty and `condition` is the closed-state line «Closed right now» / «Şu an kapalı» (Server #531, KARAR 167).
  available: boolean
  condition: string
  seats: CouncilSeat[]
  filled: number
  waitlist: Array<{ handle: string | null; streak: number; you: boolean }>
  changes: Array<{ day: string; seat: number; lost: string | null; to: string | null; toStreak: number | null }>
}
const parseCouncilSeat = (v: unknown): CouncilSeat | null => {
  const r = obj(v)
  const seat = num(r?.seat)
  if (seat == null) return null
  if (r?.empty === true) return { seat, empty: true }
  const handle = strOrNull(r?.handle)
  const streak = num(r?.streak)
  const you = bool(r?.you)
  return r?.empty === false && handle !== undefined && streak != null && you != null ? { seat, empty: false, handle, streak, you } : null
}
const parseWaiting = (v: unknown): Council['waitlist'][number] | null => {
  const r = obj(v)
  const handle = strOrNull(r?.handle)
  const streak = num(r?.streak)
  const you = bool(r?.you)
  return handle !== undefined && streak != null && you != null ? { handle, streak, you } : null
}
const parseSeatChange = (v: unknown): Council['changes'][number] | null => {
  const r = obj(v)
  const day = str(r?.day)
  const seat = num(r?.seat)
  const lost = strOrNull(r?.lost)
  const to = strOrNull(r?.to)
  const toStreak = numOrNull(r?.toStreak)
  return day != null && seat != null && lost !== undefined && to !== undefined && toStreak !== undefined ? { day, seat, lost, to, toStreak } : null
}
export const parseCouncil: Parse<Council> = (body) => {
  const b = obj(body)
  const available = bool(b?.available)
  const condition = str(b?.condition)
  const seats = list(b?.seats, parseCouncilSeat)
  const filled = num(b?.filled)
  const waitlist = list(b?.waitlist, parseWaiting)
  const changes = list(b?.changes, parseSeatChange)
  return available != null && condition != null && seats && filled != null && waitlist && changes ? { available, condition, seats, filled, waitlist, changes } : null
}

// GET /sk/council/me → { available, condition } & PlayerSeat · efsane.service.ts koltugumuOku
// (PlayerSeat: features/sk-topluluk/community.rules.ts playerSeat)
export type CouncilMe = { available: boolean; condition: string } & ({ eligible: false; reason: string } | { eligible: true; rank: number; seated: boolean; streak: number; gap: number })
export const parseCouncilMe: Parse<CouncilMe> = (body) => {
  const b = obj(body)
  const available = bool(b?.available)
  const condition = str(b?.condition)
  if (available == null || condition == null) return null
  if (b?.eligible === false) {
    const reason = str(b?.reason)
    return reason != null ? { available, condition, eligible: false, reason } : null
  }
  const rank = num(b?.rank)
  const seated = bool(b?.seated)
  const streak = num(b?.streak)
  const gap = num(b?.gap)
  return b?.eligible === true && rank != null && seated != null && streak != null && gap != null ? { available, condition, eligible: true, rank, seated, streak, gap } : null
}

// ── the weekly vote ─────────────────────────────────────────────────────────

// GET /sk/vote → OyGovdesi · efsane.service.ts oylariOku. Proposals come only from rows the Reader wrote
// (`authoredBy 'reader'`); a week without one is `empty` ("No proposal this week").
export type VoteOption = { id: string; key: string; label: string; detail: string; by: string | null; weightKeyUnits: number; voters: number }
export type VoteMine = { optionId: string; weightKeyUnits: number; lockedKeyUnits: number; lockedUntil: string }
export type VoteProposal = { id: string; topic: string; title: string; body: string | null; appliedBy: string; endsAt: string; options: VoteOption[]; myVote: VoteMine | null }
export type VoteWeek = {
  week: { opensAt: string; endsAt: string }
  empty: boolean
  proposals: VoteProposal[]
  myWeight: { forgeKeyUnits: number; keysAvailable: boolean; keyboardsAvailable: boolean }
}
const parseVoteOption = (v: unknown): VoteOption | null => {
  const r = obj(v)
  const id = str(r?.id)
  const key = str(r?.key)
  const label = str(r?.label)
  const detail = str(r?.detail)
  const by = strOrNull(r?.by)
  const weightKeyUnits = num(r?.weightKeyUnits)
  const voters = num(r?.voters)
  return id != null && key != null && label != null && detail != null && by !== undefined && weightKeyUnits != null && voters != null ? { id, key, label, detail, by, weightKeyUnits, voters } : null
}
const parseVoteMine = (v: unknown): VoteMine | null => {
  const r = obj(v)
  const optionId = str(r?.optionId)
  const weightKeyUnits = num(r?.weightKeyUnits)
  const lockedKeyUnits = num(r?.lockedKeyUnits)
  const lockedUntil = str(r?.lockedUntil)
  return optionId != null && weightKeyUnits != null && lockedKeyUnits != null && lockedUntil != null ? { optionId, weightKeyUnits, lockedKeyUnits, lockedUntil } : null
}
const parseProposal = (v: unknown): VoteProposal | null => {
  const r = obj(v)
  const id = str(r?.id)
  const topic = str(r?.topic)
  const title = str(r?.title)
  const body = strOrNull(r?.body)
  const appliedBy = str(r?.appliedBy)
  const endsAt = str(r?.endsAt)
  const options = list(r?.options, parseVoteOption)
  const myVote = r?.myVote === null ? null : parseVoteMine(r?.myVote)
  if (id == null || topic == null || title == null || body === undefined || appliedBy == null || endsAt == null || !options) return null
  return r?.myVote !== null && myVote == null ? null : { id, topic, title, body, appliedBy, endsAt, options, myVote }
}
export const parseVoteWeek: Parse<VoteWeek> = (body) => {
  const b = obj(body)
  const w = obj(b?.week)
  const opensAt = str(w?.opensAt)
  const endsAt = str(w?.endsAt)
  const empty = bool(b?.empty)
  const proposals = list(b?.proposals, parseProposal)
  const m = obj(b?.myWeight)
  const forgeKeyUnits = num(m?.forgeKeyUnits)
  const keysAvailable = bool(m?.keysAvailable)
  const keyboardsAvailable = bool(m?.keyboardsAvailable)
  if (opensAt == null || endsAt == null || empty == null || !proposals || forgeKeyUnits == null || keysAvailable == null || keyboardsAvailable == null) return null
  return { week: { opensAt, endsAt }, empty, proposals, myWeight: { forgeKeyUnits, keysAvailable, keyboardsAvailable } }
}

// POST /sk/vote {optionId, lockKeyUnits} → 201 · efsane.service.ts oyVer
// 404 OPTION_NOT_FOUND · 409 VOTE_CLOSED · ALREADY_VOTED · NO_KEYS · NO_WEIGHT · ACCOUNT_REQUIRED
export type VoteCast = { id: string; proposalId: string; optionId: string; weightKeyUnits: number; lockedKeyUnits: number; lockedUntil: string }
export const parseVoteCast: Parse<VoteCast> = (body) => {
  const b = obj(body)
  const id = str(b?.id)
  const proposalId = str(b?.proposalId)
  const optionId = str(b?.optionId)
  const weightKeyUnits = num(b?.weightKeyUnits)
  const lockedKeyUnits = num(b?.lockedKeyUnits)
  const lockedUntil = str(b?.lockedUntil)
  return id != null && proposalId != null && optionId != null && weightKeyUnits != null && lockedKeyUnits != null && lockedUntil != null
    ? { id, proposalId, optionId, weightKeyUnits, lockedKeyUnits, lockedUntil }
    : null
}

// GET /sk/vote/results → OySonucuGovdesi · efsane.service.ts oySonuclari: settled weeks only, real weights, advisory.
export type VoteResult = {
  id: string
  topic: string
  title: string
  weekStart: string
  appliedBy: string
  voters: number
  totalWeightKeyUnits: number
  tie: boolean
  winner: { id: string; label: string; share: number } | null
  options: Array<{ id: string; label: string; weightKeyUnits: number; voters: number }>
}
const parseResultOption = (v: unknown): VoteResult['options'][number] | null => {
  const r = obj(v)
  const id = str(r?.id)
  const label = str(r?.label)
  const weightKeyUnits = num(r?.weightKeyUnits)
  const voters = num(r?.voters)
  return id != null && label != null && weightKeyUnits != null && voters != null ? { id, label, weightKeyUnits, voters } : null
}
const parseVoteResult = (v: unknown): VoteResult | null => {
  const r = obj(v)
  const id = str(r?.id)
  const topic = str(r?.topic)
  const title = str(r?.title)
  const weekStart = str(r?.weekStart)
  const appliedBy = str(r?.appliedBy)
  const voters = num(r?.voters)
  const totalWeightKeyUnits = num(r?.totalWeightKeyUnits)
  const tie = bool(r?.tie)
  const w = obj(r?.winner)
  const winner = w ? { id: str(w?.id), label: str(w?.label), share: num(w?.share) } : null
  const options = list(r?.options, parseResultOption)
  if (id == null || topic == null || title == null || weekStart == null || appliedBy == null || voters == null || totalWeightKeyUnits == null || tie == null || !options) return null
  if (r?.winner !== null && (winner?.id == null || winner.label == null || winner.share == null)) return null
  return { id, topic, title, weekStart, appliedBy, voters, totalWeightKeyUnits, tie, winner: winner ? { id: winner.id!, label: winner.label!, share: winner.share! } : null, options }
}
export type VoteResults = { results: VoteResult[] }
export const parseVoteResults: Parse<VoteResults> = (body) => {
  const results = list(obj(body)?.results, parseVoteResult)
  return results ? { results } : null
}

// ── the Hall of Champions ───────────────────────────────────────────────────

// GET /sk/hall → HallGovdesi · efsane.service.ts hallOku: the live season and the closed ones with their real champions.
export type HallChampion = { lane: string; rank: number; handle: string | null; score: number; you: boolean }
export type HallSeason = { no: number; from: string; to: string; note: string | null; champions: HallChampion[] }
export type Hall = { live: { no: number; from: string; to: string; daysLeft: number } | null; seasons: HallSeason[] }
const parseChampion = (v: unknown): HallChampion | null => {
  const r = obj(v)
  const lane = str(r?.lane)
  const rank = num(r?.rank)
  const handle = strOrNull(r?.handle)
  const score = num(r?.score)
  const you = bool(r?.you)
  return lane != null && rank != null && handle !== undefined && score != null && you != null ? { lane, rank, handle, score, you } : null
}
const parseSeason = (v: unknown): HallSeason | null => {
  const r = obj(v)
  const no = num(r?.no)
  const from = str(r?.from)
  const to = str(r?.to)
  const note = strOrNull(r?.note)
  const champions = list(r?.champions, parseChampion)
  return no != null && from != null && to != null && note !== undefined && champions ? { no, from, to, note, champions } : null
}
export const parseHall: Parse<Hall> = (body) => {
  const b = obj(body)
  const l = obj(b?.live)
  const live = l ? { no: num(l?.no), from: str(l?.from), to: str(l?.to), daysLeft: num(l?.daysLeft) } : null
  const seasons = list(b?.seasons, parseSeason)
  if (!seasons || (b?.live !== null && (live?.no == null || live.from == null || live.to == null || live.daysLeft == null))) return null
  return { live: live ? { no: live.no!, from: live.from!, to: live.to!, daysLeft: live.daysLeft! } : null, seasons }
}

// ── invites ─────────────────────────────────────────────────────────────────

// GET /sk/invite → DavetDurumu · features/sk-buyume/davet.service.ts davetDurumu. The code and the link are the
// server's (`cryptohighway://invite/<code>`); a guest account gets neither (`linkRequired`).
export const INVITE_STAGES = ['SENT', 'JOINED', 'PLAYING'] as const
export type InviteStage = (typeof INVITE_STAGES)[number]
export type InviteRow = { id: string; username: string | null; stage: InviteStage; acceptedAt: string; rewardedAt: string | null; goldEarned: number }
export type InviteStatus = {
  code: string | null
  link: string | null
  linkRequired: boolean
  reward: { inviterGold: number; inviteeGold: number }
  invites: InviteRow[]
  totals: { SENT: number; JOINED: number; PLAYING: number; goldEarned: number }
  invitedBy: { username: string | null; stage: InviteStage; rewardedAt: string | null; goldEarned: number } | null
}
const parseInviteRow = (v: unknown): InviteRow | null => {
  const r = obj(v)
  const id = str(r?.id)
  const username = strOrNull(r?.username)
  const stage = oneOf(r?.stage, INVITE_STAGES)
  const acceptedAt = str(r?.acceptedAt)
  const rewardedAt = strOrNull(r?.rewardedAt)
  const goldEarned = num(r?.goldEarned)
  return id != null && username !== undefined && stage && acceptedAt != null && rewardedAt !== undefined && goldEarned != null ? { id, username, stage, acceptedAt, rewardedAt, goldEarned } : null
}
export const parseInviteStatus: Parse<InviteStatus> = (body) => {
  const b = obj(body)
  const code = strOrNull(b?.code)
  const link = strOrNull(b?.link)
  const linkRequired = bool(b?.linkRequired)
  const w = obj(b?.reward)
  const inviterGold = num(w?.inviterGold)
  const inviteeGold = num(w?.inviteeGold)
  const invites = list(b?.invites, parseInviteRow)
  const t = obj(b?.totals)
  const totals = ['SENT', 'JOINED', 'PLAYING', 'goldEarned'].map((k) => num(t?.[k]))
  const by = obj(b?.invitedBy)
  const byName = strOrNull(by?.username)
  const byStage = oneOf(by?.stage, INVITE_STAGES)
  const byRewardedAt = strOrNull(by?.rewardedAt)
  const byGold = num(by?.goldEarned)
  if (code === undefined || link === undefined || linkRequired == null || inviterGold == null || inviteeGold == null || !invites || totals.some((x) => x == null)) return null
  if (b?.invitedBy !== null && (byName === undefined || !byStage || byRewardedAt === undefined || byGold == null)) return null
  const [SENT, JOINED, PLAYING, goldEarned] = totals as number[]
  return {
    code,
    link,
    linkRequired,
    reward: { inviterGold, inviteeGold },
    invites,
    totals: { SENT, JOINED, PLAYING, goldEarned },
    invitedBy: by ? { username: byName!, stage: byStage!, rewardedAt: byRewardedAt!, goldEarned: byGold! } : null,
  }
}

// POST /sk/invite/accept {code} → 201 DavetKabulu · davet.service.ts davetKabul
// 400 INVITE_CODE_INVALID · 404 INVITE_NOT_FOUND · 409 INVITE_SELF · ALREADY_INVITED · ACCOUNT_REQUIRED
export type InviteAccepted = { id: string; stage: InviteStage; inviter: { username: string | null } }
export const parseInviteAccepted: Parse<InviteAccepted> = (body) => {
  const b = obj(body)
  const id = str(b?.id)
  const stage = oneOf(b?.stage, INVITE_STAGES)
  const username = strOrNull(obj(b?.inviter)?.username)
  return id != null && stage && username !== undefined ? { id, stage, inviter: { username } } : null
}

// ── item gifts between friends ──────────────────────────────────────────────

// GET /sk/gifts → HediyeListesi · features/sk-buyume/hediye.service.ts hediyeler (last 50 sent, last 50 received, rules)
export const GIFT_STATUSES = ['WAITING', 'CLAIMED', 'RETURNED'] as const
export type GiftStatus = (typeof GIFT_STATUSES)[number]
export type GiftRow = {
  id: string
  code: string
  from: { id: string; username: string | null }
  to: { id: string; username: string | null }
  itemCode: string
  level: number
  qty: number
  status: GiftStatus
  createdAt: string
  expiresAt: string
}
export type GiftList = { sent: GiftRow[]; received: GiftRow[]; rules: { returnAfterMs: number; currencyGiftable: boolean; h2oGiftable: boolean } }
const parseParty = (v: unknown): { id: string; username: string | null } | null => {
  const r = obj(v)
  const id = str(r?.id)
  const username = strOrNull(r?.username)
  return id != null && username !== undefined ? { id, username } : null
}
const parseGiftRow = (v: unknown): GiftRow | null => {
  const r = obj(v)
  const id = str(r?.id)
  const code = str(r?.code)
  const from = parseParty(r?.from)
  const to = parseParty(r?.to)
  const itemCode = str(r?.itemCode)
  const level = num(r?.level)
  const qty = num(r?.qty)
  const status = oneOf(r?.status, GIFT_STATUSES)
  const createdAt = str(r?.createdAt)
  const expiresAt = str(r?.expiresAt)
  if (id == null || code == null || !from || !to || itemCode == null || level == null || qty == null || !status || createdAt == null || expiresAt == null) return null
  return { id, code, from, to, itemCode, level, qty, status, createdAt, expiresAt }
}
export const parseGiftList: Parse<GiftList> = (body) => {
  const b = obj(body)
  const sent = list(b?.sent, parseGiftRow)
  const received = list(b?.received, parseGiftRow)
  const r = obj(b?.rules)
  const returnAfterMs = num(r?.returnAfterMs)
  const currencyGiftable = bool(r?.currencyGiftable)
  const h2oGiftable = bool(r?.h2oGiftable)
  return sent && received && returnAfterMs != null && currencyGiftable != null && h2oGiftable != null ? { sent, received, rules: { returnAfterMs, currencyGiftable, h2oGiftable } } : null
}

// POST /sk/gift {toUserId, itemCode, qty, level?} → 201 HediyeGonderimi · hediye.service.ts hediyeGonder. Only to a
// friend, only an item (gold and H2O cannot be gifted), never a copy bought with cash; it leaves the sender at once.
// 400 GIFT_BAD_QUANTITY · GIFT_CURRENCY · GIFT_SELF · PURCHASED_ITEM_NOT_TRANSFERABLE · 404 GIFT_ITEM_NOT_FOUND
// 409 NOT_FRIEND · NO_ITEM · GIFT_H2O_CLOSED · ACCOUNT_REQUIRED
export type GiftSent = { id: string; code: string; toUserId: string; itemCode: string; level: number; qty: number; expiresAt: string }
export const parseGiftSent: Parse<GiftSent> = (body) => {
  const b = obj(body)
  const id = str(b?.id)
  const code = str(b?.code)
  const toUserId = str(b?.toUserId)
  const itemCode = str(b?.itemCode)
  const level = num(b?.level)
  const qty = num(b?.qty)
  const expiresAt = str(b?.expiresAt)
  return id != null && code != null && toUserId != null && itemCode != null && level != null && qty != null && b?.status === 'WAITING' && expiresAt != null
    ? { id, code, toUserId, itemCode, level, qty, expiresAt }
    : null
}

// POST /sk/gift/claim {code} → 200 HediyeAlimi · hediye.service.ts hediyeAl
// 400 GIFT_CODE_INVALID · 404 GIFT_NOT_FOUND (someone else's gift too) · 409 GIFT_CLAIMED · GIFT_RETURNED · NOT_FRIEND
export type GiftClaimed = { id: string; itemCode: string; level: number; qty: number; claimedAt: string }
export const parseGiftClaimed: Parse<GiftClaimed> = (body) => {
  const b = obj(body)
  const id = str(b?.id)
  const itemCode = str(b?.itemCode)
  const level = num(b?.level)
  const qty = num(b?.qty)
  const claimedAt = str(b?.claimedAt)
  return id != null && b?.status === 'CLAIMED' && itemCode != null && level != null && qty != null && claimedAt != null ? { id, itemCode, level, qty, claimedAt } : null
}

// ── the ledger page ─────────────────────────────────────────────────────────

// GET /sk/transparency → { scope, today, days[], at } · features/sk-seffaflik/seffaflik.service.ts seffaflik, each day
// gunDto: the game's own economy ledger (EconomyMutation, keys `sk-…`, UTC days), today live and unsigned, the last
// 30 days signed. `keysMinted` null = not measured. Buyback, USDC reserve and addresses are Phase 3: not in this answer.
export type LedgerTrace = { kind: string; rows: number; usd: number; gold: number; h2o: number }
export type LedgerDay = {
  day: string
  partial: boolean
  rows: number
  netUsd: number
  mintedUsd: number
  burnedUsd: number
  arcade: { stakedUsd: number; paidUsd: number; refundedUsd: number; paidPct: number | null }
  positions: { marginUsd: number; paidUsd: number }
  events: { stakedUsd: number; paidUsd: number }
  launch: { feesUsd: number }
  keysMinted: number | null
  h2oPaid: number
  goldPaid: number
  trace: LedgerTrace[]
  signature: string | null
  signatureKeyId: string | null
}
const parseTrace = (v: unknown): LedgerTrace | null => {
  const r = obj(v)
  const f = ['rows', 'usd', 'gold', 'h2o'].map((key) => num(r?.[key]))
  const kind = str(r?.kind)
  if (kind == null || f.some((x) => x == null)) return null
  const [rows, usd, gold, h2o] = f as number[]
  return { kind, rows, usd, gold, h2o }
}
export const parseLedgerDay = (v: unknown): LedgerDay | null => {
  const d = obj(v)
  const day = str(d?.day)
  const partial = bool(d?.partial)
  const top = ['rows', 'netUsd', 'mintedUsd', 'burnedUsd', 'h2oPaid', 'goldPaid'].map((key) => num(d?.[key]))
  const a = obj(d?.arcade)
  const arcade = ['stakedUsd', 'paidUsd', 'refundedUsd'].map((key) => num(a?.[key]))
  const paidPct = numOrNull(a?.paidPct)
  const p = obj(d?.positions)
  const positions = ['marginUsd', 'paidUsd'].map((key) => num(p?.[key]))
  const e = obj(d?.events)
  const events = ['stakedUsd', 'paidUsd'].map((key) => num(e?.[key]))
  const feesUsd = num(obj(d?.launch)?.feesUsd)
  const keysMinted = numOrNull(d?.keysMinted)
  const trace = list(d?.trace, parseTrace)
  const signature = strOrNull(d?.signature)
  const signatureKeyId = strOrNull(d?.signatureKeyId)
  if (day == null || partial == null || [...top, ...arcade, ...positions, ...events].some((x) => x == null) || paidPct === undefined || feesUsd == null) return null
  if (keysMinted === undefined || !trace || signature === undefined || signatureKeyId === undefined) return null
  const [rows, netUsd, mintedUsd, burnedUsd, h2oPaid, goldPaid] = top as number[]
  const [stakedUsd, paidUsd, refundedUsd] = arcade as number[]
  const [marginUsd, positionsPaidUsd] = positions as number[]
  const [eventsStakedUsd, eventsPaidUsd] = events as number[]
  return {
    day,
    partial,
    rows,
    netUsd,
    mintedUsd,
    burnedUsd,
    arcade: { stakedUsd, paidUsd, refundedUsd, paidPct },
    positions: { marginUsd, paidUsd: positionsPaidUsd },
    events: { stakedUsd: eventsStakedUsd, paidUsd: eventsPaidUsd },
    launch: { feesUsd },
    keysMinted,
    h2oPaid,
    goldPaid,
    trace,
    signature,
    signatureKeyId,
  }
}
export type Ledger = { today: LedgerDay; days: LedgerDay[]; at: string }
export const parseLedger: Parse<Ledger> = (body) => {
  const b = obj(body)
  const today = parseLedgerDay(b?.today)
  const days = list(b?.days, parseLedgerDay)
  const at = str(b?.at)
  return today && days && at != null ? { today, days, at } : null
}

// GET /sk/transparency/day/:day (YYYY-MM-DD, UTC) → { scope, day } · seffaflik.service.ts seffaflikGunu
// 400 DAY_INVALID · 404 DAY_NOT_FOUND (a day still to come, or a day with no ledger row)
export const parseLedgerOneDay: Parse<LedgerDay> = (body) => parseLedgerDay(obj(body)?.day)

// ── calls (every one needs a player: without a session it is not made) ─────────────────────────────────────────

export const fetchLegend = (signal?: AbortSignal): Promise<ApiResult<Legend>> => apiGet('/sk/legend', parseLegend, { auth: true, signal })
export const claimLegend = (keyboardId?: string): Promise<ApiResult<LegendClaim>> => apiPost('/sk/legend/claim', keyboardId ? { keyboardId } : {}, parseLegendClaim, { auth: true })
export const askShield = (): Promise<ApiResult<never>> => apiPost('/sk/legend/shield', {}, noBody, { auth: true })
export const fetchCouncil = (signal?: AbortSignal): Promise<ApiResult<Council>> => apiGet('/sk/council', parseCouncil, { auth: true, signal })
export const fetchCouncilMe = (signal?: AbortSignal): Promise<ApiResult<CouncilMe>> => apiGet('/sk/council/me', parseCouncilMe, { auth: true, signal })
export const fetchVoteWeek = (signal?: AbortSignal): Promise<ApiResult<VoteWeek>> => apiGet('/sk/vote', parseVoteWeek, { auth: true, signal })
export const castVote = (optionId: string, lockKeyUnits: number): Promise<ApiResult<VoteCast>> =>
  apiPost('/sk/vote', { optionId, lockKeyUnits: Math.max(0, Math.floor(lockKeyUnits)) }, parseVoteCast, { auth: true })
export const fetchVoteResults = (signal?: AbortSignal): Promise<ApiResult<VoteResults>> => apiGet('/sk/vote/results', parseVoteResults, { auth: true, signal })
export const fetchHall = (signal?: AbortSignal): Promise<ApiResult<Hall>> => apiGet('/sk/hall', parseHall, { auth: true, signal })
export const fetchInvite = (signal?: AbortSignal): Promise<ApiResult<InviteStatus>> => apiGet('/sk/invite', parseInviteStatus, { auth: true, signal })
export const acceptInvite = (code: string): Promise<ApiResult<InviteAccepted>> => apiPost('/sk/invite/accept', { code: code.trim() }, parseInviteAccepted, { auth: true })
export const fetchGifts = (signal?: AbortSignal): Promise<ApiResult<GiftList>> => apiGet('/sk/gifts', parseGiftList, { auth: true, signal })
export const sendGift = (gift: { toUserId: string; itemCode: string; qty: number; level?: number }): Promise<ApiResult<GiftSent>> =>
  apiPost('/sk/gift', gift, parseGiftSent, { auth: true })
export const claimGift = (code: string): Promise<ApiResult<GiftClaimed>> => apiPost('/sk/gift/claim', { code: code.trim() }, parseGiftClaimed, { auth: true })
export const fetchLedger = (signal?: AbortSignal): Promise<ApiResult<Ledger>> => apiGet('/sk/transparency', parseLedger, { auth: true, signal })
export const fetchLedgerDay = (day: string, signal?: AbortSignal): Promise<ApiResult<LedgerDay>> =>
  apiGet(`/sk/transparency/day/${encodeURIComponent(day)}`, parseLedgerOneDay, { auth: true, signal })
