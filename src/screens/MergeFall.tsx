import { Link } from '@tanstack/react-router'
import { useTranslation } from '../i18n'
import { Trans } from '../i18n/msg'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { RARITY_COLOR } from '../components/cosmetics/CosmeticGlyph'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { TIER_LOOK } from '../components/keyboard/tierPalette'
import { AppBar } from '../components/layout/AppBar'
import { clock } from '../core/clock'
import { fmtDuration, fmtInt, fmtNum, fmtPercent } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emit } from '../fx/particles'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { COSMETIC_BY_ID } from '@ch/sk-core/rules/cosmetics'
import { seedHash } from '@ch/sk-core/rules/hash'
import { tierName } from '@ch/sk-core/rules/keyboard'
import {
  MF,
  MF_TIERS,
  PAL_TIER,
  cellIndex,
  dropKeycap,
  emptyCells,
  fallMsPerRow,
  landingRow,
  mergeFallBoard,
  mfDropChance,
  rangePct,
  spawnTier,
  tierPoints,
  type MfEvent,
  type MfTile,
} from '@ch/sk-core/rules/merge-fall'
import { getQuote, useWatchSymbols } from '../store/prices'
import type { M4Board, MfGame, MfMove, MfResult, MfSample } from '../api/m4'
import { finishMergeFall as finishServerGame, startMergeFall, useM4Crowd, useM4Own, useMfBoard, useMfGames, whyKey, type M4Fail } from '../store/sunucu/m4'
import { useGame, utcDayKey, type MergeFallGame } from '../store/store'
import { palette } from '../theme/palette'
import { currentLang } from '../i18n/lang'
import { fmtAgoT } from '../i18n/ago'
import { rarityLabel } from './lfa/lfaText'

const BTC = ['BTCUSDT']

type Piece = { tier: number; col: number; row: number }

type Game = {
  id: string
  seed: number
  cells: (MfTile | null)[]
  piece: Piece | null
  next: number
  spawnIndex: number
  idCounter: number
  score: number
  merges: number
  maxChain: number
  highest: number
  pals: number
  drops: number
  dropIndex: number
  soft: boolean
  startedAt: number
  pausedUntil: number
  // The game server's game (its id), or null for a game that counts in this browser only.
  serverId: string | null
  // The move ledger the server rebuilds the board from: the column each keycap was let go in, in order.
  moves: MfMove[]
}

type View = { cells: (MfTile | null)[]; piece: Piece | null; next: number; score: number; highest: number; merges: number; drops: number }

const EMPTY_VIEW: View = { cells: emptyCells(), piece: null, next: 0, score: 0, highest: 0, merges: 0, drops: 0 }

const cellStyle = (col: number, row: number): CSSProperties => ({
  left: `${(col / MF.cols) * 100}%`,
  top: `${(row / MF.rows) * 100}%`,
  width: `${100 / MF.cols}%`,
  height: `${100 / MF.rows}%`,
})

// A keycap in the tier's material and light. The number is its place on the ladder; the ladder names it.
function Keycap({ tier, ghost = false }: { tier: number; ghost?: boolean }) {
  const { t } = useTranslation('mergeFall')
  const tn = MF_TIERS[tier]!
  const look = TIER_LOOK[tn]
  const glow = look.glowBase > 0 ? `0 0 ${Math.round(6 + look.glowBase * 18)}px ${look.glow}${Math.round(look.glowBase * 200).toString(16).padStart(2, '0')}, ` : ''
  return (
    <div
      role="img"
      aria-label={t('keycap.aria', { tier: tierName(tn) })}
      className={`relative h-full w-full rounded-[18%] border-2 ${ghost ? 'opacity-25' : ''}`}
      style={{ background: `linear-gradient(${look.caseTop}, ${look.cap})`, borderColor: look.capEdge, boxShadow: `${glow}inset 0 -4px 0 rgba(0,0,0,0.35)` }}
    >
      <div className="absolute inset-[17%] rounded-[16%]" style={{ background: look.dish }} />
      {(tn === 'legendary' || tn === 'ancient-legendary') && <div className="absolute inset-x-[22%] bottom-[25%] h-[2px] rounded-full" style={{ background: look.glow, opacity: tn === 'ancient-legendary' ? 1 : 0.75 }} />}
      {tn === 'primal' && (
        <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full animate-heartbeat" aria-hidden="true">
          <path d="M8 33 L16 23 L20 26 L27 13 L32 17" fill="none" stroke={look.glow} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      )}
      {tn === 'pal' && <div className="absolute -inset-[2px] animate-ember-flicker rounded-[18%] border-2 border-amber" />}
      <span className="absolute inset-0 flex items-center justify-center text-[clamp(11px,3.4vw,18px)] font-bold" style={{ color: look.legend }}>
        {tier + 1}
      </span>
    </div>
  )
}

// BTC's range over the last minute, sampled every second, sets the fall speed.
function useBtcFall(warm: MfSample[] | null) {
  useWatchSymbols(BTC)
  const samples = useRef<Array<{ t: number; price: number }>>([])
  // A server game warms the speed with the server's own samples of the minute before it (the server's time limit
  // reads the same samples), so the first minute does not fall slower here than the server allows.
  useEffect(() => {
    if (!warm || warm.length === 0) return
    const have = new Set(samples.current.map((x) => x.t))
    samples.current = [...warm.filter((x) => !have.has(x.t)), ...samples.current].sort((a, b) => a.t - b.t)
  }, [warm])
  const [state, setState] = useState({ volPct: 0, fallMs: fallMsPerRow(0), status: null as string | null, spike: false })
  useEffect(() => {
    const tick = () => {
      const now = clock.now()
      const q = getQuote('BTCUSDT')
      if (q) samples.current = [...samples.current.filter((s) => s.t >= now - 90_000 && s.t <= now), { t: now, price: q.price }]
      const spike = useGame.getState().mergeVolSpikeUntil > now
      const volPct = rangePct(samples.current, now) + (spike ? MF.spikePct : 0)
      setState({ volPct, fallMs: fallMsPerRow(volPct), status: q?.status ?? null, spike })
    }
    tick()
    const id = window.setInterval(tick, 1_000)
    return () => window.clearInterval(id)
  }, [])
  return state
}

// Today's real board from the game server (finished games only, no bots); nobody yet = the empty line.
function ServerBoardCard({ now, board }: { now: number; board: M4Board | null | undefined }) {
  const { t } = useTranslation('mergeFall')
  const windowStart = useGame((s) => s.competition.windowStart)
  return (
    <div className="flex items-start gap-1.5">
      <Link to="/leaderboards" className="block rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('board.title')}</p>
        <p className="mt-0.5 tabular-nums">
          {board?.you ? <b className="text-amber">#{fmtInt(board.you.rank, currentLang())}</b> : <span className="text-amber-dim">{t('board.notRanked')}</span>} {board && board.total > 0 && <span className="text-amber-dim">{t('board.of', { total: fmtInt(board.total, currentLang()) })}</span>} · {t('board.best')}{' '}
          {board?.you?.tier && <span className="mr-1 text-[10px] text-amber-dim">{t('m4:board.keyboard', { tier: tierName(board.you.tier), plus: board.you.plus ?? 0 })} ·</span>}
          <span className="text-amber">{board?.you ? fmtInt(board.you.value, currentLang()) : '—'}</span>
        </p>
        <p className="tabular-nums text-amber-dim">
          {t('board.leaderCutoff', { leader: board?.rows[0] ? fmtInt(board.rows[0].value, currentLang()) : '—', cutoff: fmtDuration(nextCutoffAt(windowStart) - now) })}
          {board?.rows[0]?.tier && <span className="ml-1 text-[10px]">{t('m4:board.leaderKeyboard', { handle: board.rows[0].handle, tier: tierName(board.rows[0].tier), plus: board.rows[0].plus ?? 0 })}</span>}
        </p>
        <p className="text-[10px] text-amber-faint">{board && board.total === 0 ? t('m4:board.nobody') : t('m4:board.server')}</p>
      </Link>
      <Info id="mf.board" />
    </div>
  )
}

function BoardCard({ now }: { now: number }) {
  const crowd = useM4Crowd()
  const server = useMfBoard()
  if (crowd) return <ServerBoardCard now={now} board={server} />
  return <LocalBoardCard now={now} />
}

function LocalBoardCard({ now }: { now: number }) {
  const { t } = useTranslation('mergeFall')
  const seed = useGame((s) => s.worldSeed)
  const wallet = useGame((s) => s.wallet)
  const games = useGame((s) => s.mergeFall.games)
  const windowStart = useGame((s) => s.competition.windowStart)
  const kb = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId) ?? null)
  const today = games.filter((g) => g.at > windowStart)
  const best = today.length > 0 ? Math.max(...today.map((g) => g.score)) : 0
  const tick = Math.floor(now / 10_000)
  const board = useMemo(
    () =>
      mergeFallBoard({
        seed,
        dayKey: utcDayKey(windowStart),
        dayStart: windowStart,
        now: tick * 10_000,
        you: wallet && today.length > 0 ? { handle: wallet.handle, tier: kb?.tier ?? 'standard', plus: kb?.plus ?? 0, score: best, games: today.length } : null,
        top: 1,
      }),
    [seed, windowStart, tick, wallet, kb, today.length, best],
  )
  return (
    <div className="flex items-start gap-1.5">
      <Link to="/leaderboards" className="block rounded-lg border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('board.title')}</p>
        <p className="mt-0.5 tabular-nums">
          {board.you ? <b className="text-amber">#{fmtInt(board.you.rank, currentLang())}</b> : <span className="text-amber-dim">{t('board.notRanked')}</span>} {board.total != null && <span className="text-amber-dim">{t('board.of', { total: fmtInt(board.total, currentLang()) })}</span>} · {t('board.best')}{' '}
          <span className="text-amber">{fmtInt(best, currentLang())}</span>
        </p>
        <p className="tabular-nums text-amber-dim">
          {t('board.leaderCutoff', { leader: board.rows[0] ? fmtInt(board.rows[0].score, currentLang()) : '—', cutoff: fmtDuration(nextCutoffAt(windowStart) - now) })}
        </p>
      </Link>
      <Info id="mf.board" />
    </div>
  )
}

function TierLadder({ highest }: { highest: number }) {
  const { t } = useTranslation('mergeFall')
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('ladder.title')} <Info id="mf.score" /> <Info id="mf.drops" />
      </p>
      <ul className="space-y-1 tabular-nums">
        {MF_TIERS.map((tn, i) => (
          <li key={tn} className={`flex items-center gap-2 rounded-sm px-1 py-0.5 ${i <= highest ? 'text-amber' : 'text-amber-dim'}`}>
            <span className="w-4 text-right font-bold">{i + 1}</span>
            <KeyboardIcon tier={tn} size={26} />
            <span className="min-w-0 flex-1 truncate">{tierName(tn)}</span>
            <span className="w-14 text-right">{i === 0 ? '—' : `+${fmtInt(tierPoints(i), currentLang())}`}</span>
            <span className="w-9 text-right text-[10px] text-amber-dim">{mfDropChance(i) > 0 ? fmtPercent(mfDropChance(i) * 100, currentLang()) : ''}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[10px] text-amber-faint">{t('ladder.foot')}</p>
    </section>
  )
}

function ServerGames({ games, now }: { games: readonly MfGame[] | null | undefined; now: number }) {
  const { t } = useTranslation('mergeFall')
  const done = (games ?? []).filter((g) => g.status !== 'OPEN')
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 text-[10px] tracking-[0.22em] text-amber-dim">{t('m4:mf.gamesServer')}</p>
      {done.length === 0 ? (
        <p className="text-amber-dim">{t('games.empty')}</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {done.slice(0, 6).map((g) => (
            <li key={g.id} className="flex items-center gap-2">
              {g.tierMax != null ? <KeyboardIcon tier={MF_TIERS[g.tierMax]!} size={22} /> : <span className="w-[22px]" />}
              <span className="min-w-0 flex-1 truncate text-amber-dim">{g.status === 'VOID' ? t('m4:runs.void') : g.tierMax != null ? tierName(MF_TIERS[g.tierMax]!) : '—'}</span>
              <span className="text-amber">{g.score != null ? fmtInt(g.score, currentLang()) : '—'}</span>
              <span className="w-16 text-right text-amber-dim">{g.gold != null ? t('games.gold', { gold: g.gold }) : ''}</span>
              <span className="w-10 text-right text-amber-faint">{fmtAgoT(now - Date.parse(g.startedAt))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RecentGames({ games, now }: { games: readonly MergeFallGame[]; now: number }) {
  const { t } = useTranslation('mergeFall')
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 text-[10px] tracking-[0.22em] text-amber-dim">{t('games.title')}</p>
      {games.length === 0 ? (
        <p className="text-amber-dim">{t('games.empty')}</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {games.slice(0, 6).map((g) => (
            <li key={g.id} className="flex items-center gap-2">
              <KeyboardIcon tier={MF_TIERS[g.highestTier]!} size={22} />
              <span className="min-w-0 flex-1 truncate text-amber-dim">{tierName(MF_TIERS[g.highestTier]!)}</span>
              <span className="text-amber">{fmtInt(g.score, currentLang())}</span>
              <span className="w-16 text-right text-amber-dim">
                {t('games.gold', { gold: g.gold })}{g.drops > 0 ? ` · ${g.drops}` : ''}
              </span>
              <span className="w-10 text-right text-amber-faint">{fmtAgoT(now - g.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function MergeFall() {
  const { t } = useTranslation('mergeFall')
  const games = useGame((s) => s.mergeFall.games)
  const own = useM4Own()
  const serverGames = useMfGames()
  const now = useClockNow(1_000)
  const [warm, setWarm] = useState<MfSample[] | null>(null)
  const fall = useBtcFall(warm)
  const fallRef = useRef(fall.fallMs)
  fallRef.current = fall.fallMs
  const wellRef = useRef<HTMLDivElement>(null)
  const g = useRef<Game | null>(null)
  const seq = useRef(0)
  const [phase, setPhase] = useState<'idle' | 'live' | 'over'>('idle')
  const [view, setView] = useState<View>(EMPTY_VIEW)
  const [banner, setBanner] = useState<{ id: number; text: string; color: string } | null>(null)
  const [palAt, setPalAt] = useState<number | null>(null)
  const [result, setResult] = useState<MergeFallGame | null>(null)
  // A server game's end: the server rebuilds the board from the moves and alone decides the result.
  const [served, setServed] = useState<
    { kind: 'sending' } | { kind: 'server'; res: MfResult } | { kind: 'unsent'; fail: M4Fail; id: string; moves: MfMove[] } | { kind: 'local'; note: M4Fail | null } | null
  >(null)
  const [asking, setAsking] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const sync = () => {
    const s = g.current
    if (!s) return
    setView({ cells: s.cells, piece: s.piece, next: s.next, score: s.score, highest: s.highest, merges: s.merges, drops: s.drops })
  }

  const say = (text: string, color = palette.accent) => {
    const id = ++seq.current
    setBanner({ id, text, color })
    window.setTimeout(() => setBanner((b) => (b?.id === id ? null : b)), 1_700)
  }

  const burst = (col: number, row: number, tier: number) => {
    const r = wellRef.current?.getBoundingClientRect()
    if (!r) return
    const x = r.left + ((col + 0.5) / MF.cols) * r.width
    const y = r.top + ((row + 0.5) / MF.rows) * r.height
    emit(tier >= 5 ? 'ember' : 'spark', x, y, 8 + tier * 6, 0.6 + tier * 0.15)
  }

  const handle = (events: readonly MfEvent[]) => {
    const s = g.current
    if (!s) return
    for (const e of events) {
      s.score += e.points
      s.merges += 1
      s.maxChain = Math.max(s.maxChain, e.chain)
      s.highest = Math.max(s.highest, e.toTier)
      burst(e.col, e.row, e.toTier)
      play('click', { gain: 0.55, rate: 0.75 + e.toTier * 0.13 })
      if (e.chain >= 2) {
        play('tick', { gain: 0.4, rate: 1 + e.chain * 0.15 })
        say(t('banner.chain', { chain: e.chain, points: fmtInt(e.points, currentLang()) }))
      }
      // A server game's drops are the server's roll at the end (its seed, its record of your first drop).
      if (e.toTier >= 2 && !s.serverId) {
        const owned = useGame.getState().mergeFallDrop({ gameId: s.id, index: s.dropIndex++, tier: e.toTier, now: clock.now() })
        if (owned) {
          const def = COSMETIC_BY_ID[owned.defId]
          s.drops += 1
          play('rarity', { gain: 0.6, rate: def?.rarity === 'relic' ? 1.35 : def?.rarity === 'epic' ? 1.2 : 1 })
          if (def) say(t('banner.cosmeticDrop', { name: def.name, rarity: rarityLabel(def.rarity) }), RARITY_COLOR[def.rarity])
        }
      }
      if (e.toTier === PAL_TIER) {
        s.pals += 1
        s.pausedUntil = performance.now() + 2_600
        setPalAt(Date.now())
        play('clang', { gain: 0.6, rate: 0.8 })
        play('fire', { gain: 0.6 })
        play('chime', { gain: 0.7 })
        const r = wellRef.current?.getBoundingClientRect()
        if (r) emit('ember', r.left + r.width / 2, r.top + r.height / 2, 120, 1.8)
        window.setTimeout(() => setPalAt(null), 2_600)
      }
    }
  }

  const spawn = () => {
    const s = g.current
    if (!s) return
    // The presenter's forced PAL piece is for local games: a server game's keycaps are spawnTier(seed, i), no more.
    const game = useGame.getState()
    const tier = !s.serverId && game.takeForcedPrimal() ? PAL_TIER - 1 : s.next
    s.piece = { tier, col: s.piece?.col ?? 2, row: -1 }
    s.next = !s.serverId && useGame.getState().forceMergePrimal > 0 ? PAL_TIER - 1 : spawnTier(s.seed, s.spawnIndex++)
  }

  const send = async (id: string, moves: MfMove[]) => {
    setServed({ kind: 'sending' })
    const r = await finishServerGame(id, moves)
    if (!mounted.current) return
    setServed(r.ok ? { kind: 'server', res: r.data } : { kind: 'unsent', fail: r, id, moves })
  }

  const gameOver = () => {
    const s = g.current
    if (!s) return
    s.piece = null
    sync()
    setPhase('over')
    if (s.serverId) {
      // What the screen counted is shown until the server's answer replaces it.
      setResult({ id: s.id, at: clock.now(), score: s.score, highestTier: s.highest, merges: s.merges, maxChain: s.maxChain, pals: s.pals, drops: 0, durationMs: Math.round(performance.now() - s.startedAt), gold: 0 })
      void send(s.serverId, [...s.moves])
    } else {
      setResult(useGame.getState().finishMergeFall({ id: s.id, at: clock.now(), score: s.score, highestTier: s.highest, merges: s.merges, maxChain: s.maxChain, pals: s.pals, drops: s.drops, durationMs: Math.round(performance.now() - s.startedAt) }))
    }
    play('hiss', { gain: 0.6 })
    const well = wellRef.current
    if (well) {
      well.classList.remove('animate-shake')
      void well.offsetWidth
      well.classList.add('animate-shake')
    }
  }

  const lock = () => {
    const s = g.current
    if (!s?.piece) return
    const p = s.piece
    // The ledger takes every keycap let go, the one that overflows the box included (the server's `keycaps`).
    s.moves.push({ i: s.moves.length, col: p.col })
    const r = dropKeycap(s.cells, p.col, { id: ++s.idCounter, tier: p.tier })
    if (!r.placed) {
      gameOver()
      return
    }
    s.cells = r.cells
    s.highest = Math.max(s.highest, p.tier)
    play('thock', { gain: 0.45, rate: 1.1 - p.tier * 0.05 })
    handle(r.events)
    spawn()
    sync()
  }

  const move = (dir: -1 | 1) => {
    const s = g.current
    const p = s?.piece
    if (!s || !p || performance.now() < s.pausedUntil) return
    const col = p.col + dir
    if (col < 0 || col >= MF.cols) return
    if (p.row >= 0 && s.cells[cellIndex(col, p.row)]) return
    s.piece = { ...p, col }
    play('tick', { gain: 0.15 })
    sync()
  }

  const hardDrop = () => {
    const s = g.current
    if (!s?.piece || performance.now() < s.pausedUntil) return
    const land = landingRow(s.cells, s.piece.col)
    if (land >= 0) s.piece = { ...s.piece, row: land }
    lock()
  }

  // A game on the game server's seed when it starts one (a signed-in player), else one for this browser.
  const start = async () => {
    if (asking) return
    let server: { id: string; seed: number } | null = null
    let note: M4Fail | null = null
    if (own) {
      setAsking(true)
      const r = await startMergeFall()
      setAsking(false)
      if (!mounted.current) return
      if (r.ok) {
        server = { id: r.data.id, seed: r.data.seed }
        setWarm(r.data.volSamples)
      } else note = r
    }
    const id = server?.id ?? `merge-${Date.now()}`
    const seed = server?.seed ?? seedHash(`${useGame.getState().worldSeed}:${id}`)
    g.current = { id, seed, cells: emptyCells(), piece: null, next: spawnTier(seed, 0), spawnIndex: 1, idCounter: 0, score: 0, merges: 0, maxChain: 0, highest: 0, pals: 0, drops: 0, dropIndex: 0, soft: false, startedAt: performance.now(), pausedUntil: 0, serverId: server?.id ?? null, moves: [] }
    spawn()
    setResult(null)
    setServed(server ? null : { kind: 'local', note })
    setPhase('live')
    sync()
    play('wake', { gain: 0.5 })
  }

  // The fall: one row per tick at the BTC-driven speed, faster while ↓ is held, paused for a PAL's birth.
  useEffect(() => {
    if (phase !== 'live') return
    let timer = 0
    const step = () => {
      const s = g.current
      if (!s?.piece) return
      const wait = s.pausedUntil - performance.now()
      if (wait > 0) {
        timer = window.setTimeout(step, wait)
        return
      }
      const land = landingRow(s.cells, s.piece.col)
      if (s.piece.row < land) {
        s.piece = { ...s.piece, row: s.piece.row + 1 }
        sync()
      } else {
        lock()
      }
      if (g.current?.piece) timer = window.setTimeout(step, g.current.soft ? MF.softDropMs : fallRef.current)
    }
    timer = window.setTimeout(step, fallRef.current)
    const onDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1)
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1)
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        if (g.current) g.current.soft = true
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (!e.repeat) hardDrop()
      } else return
      e.preventDefault()
    }
    const onUp = (e: KeyboardEvent) => {
      if ((e.code === 'ArrowDown' || e.code === 'KeyS') && g.current) g.current.soft = false
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [phase])

  // Space starts a game from the start or result screen.
  useEffect(() => {
    if (phase === 'live') return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.tagName === 'BUTTON')) return
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        void start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, own, asking])

  const tiles = view.cells.flatMap((tile, i) => (tile ? [{ tile, col: i % MF.cols, row: Math.floor(i / MF.cols) }] : []))
  const ghostRow = view.piece ? landingRow(view.cells, view.piece.col) : -1
  const nextTier = MF_TIERS[view.next]!

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1180px] px-3 py-4">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('page.kicker')} <Info id="mf.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('page.title')}</h1>
            <p className="mt-1 max-w-[64ch] text-sm text-amber/85">{t('page.intro')}</p>
          </div>
          <BoardCard now={now} />
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-lg border border-line bg-panel p-3">
            <div className="mx-auto grid max-w-[520px] grid-cols-3 gap-2 text-xs">
              <div>
                <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
                  {t('hud.score')} <Info id="mf.score" />
                </p>
                <p className="text-2xl font-bold tabular-nums text-amber">{fmtInt(view.score, currentLang())}</p>
                <p className="text-[10px] tabular-nums text-amber-dim">
                  {t('hud.merges', { n: view.merges })}{view.drops > 0 ? ` · ${t('hud.drops', { n: view.drops })}` : ''}
                </p>
              </div>
              <div>
                <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('hud.highest')}</p>
                <p className="flex items-center gap-1.5 font-bold text-amber">
                  <KeyboardIcon tier={MF_TIERS[view.highest]!} size={30} />
                  <span className="min-w-0 truncate">{tierName(MF_TIERS[view.highest]!)}</span>
                </p>
              </div>
              <div>
                <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
                  {t('hud.next')} <Info id="mf.next" />
                </p>
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 shrink-0">{phase === 'live' && <Keycap tier={view.next} />}</div>
                  <span className="min-w-0 truncate text-amber-dim">{phase === 'live' ? tierName(nextTier) : '—'}</span>
                </div>
              </div>
            </div>

            <div className="mx-auto mt-2 flex max-w-[520px] flex-wrap items-center justify-between gap-2 rounded-md border border-line px-2 py-1.5 text-[11px] tabular-nums">
              <span className="flex items-center gap-1.5">
                <span className={`rounded-sm border px-1 text-[9px] font-bold tracking-[0.15em] ${fall.status === 'live' ? 'border-data text-data' : 'border-line text-amber-dim'}`}>{fall.status === 'live' ? t('terminalScreen:feed.live') : fall.status === 'offline' ? t('terminalScreen:feed.offline') : fall.status === 'lastTrade' ? t('terminalScreen:feed.lastTrade') : '…'}</span>
                <span>
                  <Trans t={t} i18nKey="speed.range" values={{ pct: fmtPercent(fall.volPct, currentLang(), { min: 3, max: 3 }) }} components={{ b: <b className="text-amber" /> }} />
                </span>
                {fall.spike && <span className="rounded-sm bg-ember px-1 text-[9px] font-bold text-ink">SPIKE</span>}
              </span>
              <span className="flex items-center gap-1.5 text-amber-dim">
                {/* One flex item: the row's gap would split "<b>0,62 sn</b>'de" (TR suffix) from its number. */}
                <span>
                  <Trans t={t} i18nKey="speed.rowEvery" values={{ s: fmtNum(fall.fallMs / 1000, currentLang(), 2) }} components={{ b: <b className="text-amber" /> }} />
                </span>{' '}
                <Info id="mf.speed" />
              </span>
            </div>

            <div
              ref={wellRef}
              data-no-info-press
              className="relative mx-auto mt-3 aspect-[6/9] w-full max-w-[340px] touch-none select-none overflow-hidden rounded-lg border-2 border-amber-dim bg-ink"
              onPointerDown={(e) => {
                const s = g.current
                if (phase !== 'live' || !s?.piece) return
                const r = e.currentTarget.getBoundingClientRect()
                const col = Math.max(0, Math.min(MF.cols - 1, Math.floor(((e.clientX - r.left) / r.width) * MF.cols)))
                const p = s.piece
                const step = col > p.col ? 1 : -1
                for (let c = p.col; c !== col; c += step) {
                  const cur = g.current?.piece
                  if (!cur) break
                  move(step)
                  if (g.current?.piece?.col === cur.col) break
                }
                hardDrop()
              }}
            >
              {Array.from({ length: MF.cols - 1 }, (_, c) => (
                <div key={c} className="absolute inset-y-0 w-px bg-line" style={{ left: `${((c + 1) / MF.cols) * 100}%` }} aria-hidden="true" />
              ))}
              {view.piece && ghostRow >= 0 && (
                <div className="absolute p-[3px]" style={cellStyle(view.piece.col, ghostRow)} aria-hidden="true">
                  <Keycap tier={view.piece.tier} ghost />
                </div>
              )}
              <AnimatePresence>
                {tiles.map(({ tile, col, row }) => (
                  <motion.div key={tile.id} layout exit={{ scale: 0.3, opacity: 0 }} transition={{ type: 'spring', stiffness: 700, damping: 42 }} className="absolute p-[3px]" style={cellStyle(col, row)}>
                    <motion.div key={tile.tier} initial={{ scale: 1.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 18 }} className="h-full w-full">
                      <Keycap tier={tile.tier} />
                    </motion.div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {view.piece && view.piece.row >= 0 && (
                <div className="absolute p-[3px]" style={cellStyle(view.piece.col, view.piece.row)}>
                  <Keycap tier={view.piece.tier} />
                </div>
              )}
              {view.piece && view.piece.row < 0 && (
                <div className="absolute top-0 h-1 rounded-b bg-amber" style={{ left: `${(view.piece.col / MF.cols) * 100}%`, width: `${100 / MF.cols}%` }} aria-hidden="true" />
              )}

              {banner && (
                <motion.p key={banner.id} initial={{ scale: 1.2, opacity: 0.5 }} animate={{ scale: 1, opacity: 1 }} className="pointer-events-none absolute inset-x-1 top-2 z-[3] text-center text-[12px] font-bold tracking-[0.12em]" style={{ color: banner.color, textShadow: `0 0 8px ${palette.ink}` }}>
                  {banner.text}
                </motion.p>
              )}

              {palAt != null && (
                <motion.div key={palAt} initial={{ opacity: 0.4, scale: 1.2 }} animate={{ opacity: 1, scale: 1 }} className="absolute inset-0 z-[4] flex flex-col items-center justify-center gap-2 bg-ink/80 p-3 text-center">
                  <KeyboardIcon tier="pal" size={110} />
                  <p className="glow font-forge text-lg font-bold leading-tight text-amber sm:text-xl">{t('pal.title')}</p>
                  <p className="text-xs text-amber">{t('pal.body', { points: fmtInt(tierPoints(PAL_TIER), currentLang()) })}</p>
                  <Info id="mf.pal" />
                </motion.div>
              )}

              {phase !== 'live' && (
                <div className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-2 bg-ink/90 p-4 text-center">
                  {phase === 'idle' ? (
                    <>
                      <p className="font-forge text-2xl font-bold text-amber">{t('idle.title')}</p>
                      <p className="max-w-[34ch] text-xs text-amber/85">{t('idle.body')}</p>
                      <button type="button" disabled={asking} onPointerDown={() => void start()} className="pressable mt-1 rounded-md bg-amber px-5 py-2 font-bold tracking-[0.15em] text-ink disabled:opacity-50">
                        {t('idle.start')}
                      </button>
                      <p className="flex items-center gap-1.5 text-[10px] text-amber-dim">
                        {t('idle.orSpace')} <Info id="mf.merge" />
                      </p>
                      <p className="max-w-[34ch] text-[10px] text-amber-faint">{asking ? t('m4:connecting') : own ? t('m4:preview') : t('m4:source.local')}</p>
                    </>
                  ) : (
                    result && (
                      <>
                        <p className="text-[10px] tracking-[0.3em] text-ember">{t('over.title')}</p>
                        {served?.kind === 'server' ? (
                          <>
                            <motion.p initial={{ scale: 1.6, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className={`glow text-4xl font-bold tabular-nums ${served.res.status === 'DONE' ? 'text-amber' : 'text-amber-dim'}`}>
                              {served.res.score != null ? fmtInt(served.res.score, currentLang()) : '—'}
                            </motion.p>
                            {served.res.tierMax != null && (
                              <p className="flex items-center gap-1.5 text-sm text-amber">
                                <KeyboardIcon tier={MF_TIERS[served.res.tierMax]!} size={28} /> {tierName(MF_TIERS[served.res.tierMax]!)}
                              </p>
                            )}
                            {served.res.status === 'DONE' && (
                              <p className="text-xs tabular-nums text-amber-dim">{t('over.line', { merges: served.res.merges ?? 0, chain: served.res.chainMax ?? 0, gold: served.res.gold })}</p>
                            )}
                            <p className={`max-w-[34ch] text-[11px] ${served.res.status === 'DONE' ? 'text-amber-dim' : 'text-ember'}`}>
                              {served.res.status === 'DONE' ? t('m4:mf.counted') : t('m4:mf.void', { reason: served.res.voidReason ?? '—' })}
                            </p>
                            {served.res.dropsGrant === 'PENDING_M2' && <p className="max-w-[34ch] text-[10px] text-amber-dim">{t('m4:mf.dropsPending', { n: served.res.drops.length })}</p>}
                          </>
                        ) : (
                          <>
                            <motion.p initial={{ scale: 1.6, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className={`glow text-4xl font-bold tabular-nums ${served?.kind === 'local' || served == null ? 'text-amber' : 'text-amber-dim'}`}>
                              {fmtInt(result.score, currentLang())}
                            </motion.p>
                            <p className="flex items-center gap-1.5 text-sm text-amber">
                              <KeyboardIcon tier={MF_TIERS[result.highestTier]!} size={28} /> {tierName(MF_TIERS[result.highestTier]!)}
                            </p>
                            {served?.kind === 'local' && (
                              <p className="text-xs tabular-nums text-amber-dim">
                                {t('over.line', { merges: result.merges, chain: result.maxChain, gold: result.gold })}
                                {result.drops > 0 ? ` · ${t(result.drops === 1 ? 'over.cosmetic' : 'over.cosmetics', { n: result.drops })}` : ''}
                              </p>
                            )}
                            <p className={`max-w-[34ch] text-[11px] ${served?.kind === 'unsent' ? 'text-ember' : 'text-amber-dim'}`}>
                              {served?.kind === 'sending'
                                ? t('m4:mf.sending')
                                : served?.kind === 'unsent'
                                  ? t('m4:mf.notSent', { why: t(whyKey(served.fail)) })
                                  : served?.kind === 'local' && served.note
                                    ? t('m4:mf.notStarted', { why: t(whyKey(served.note)) })
                                    : t('m4:source.local')}
                            </p>
                            {served?.kind === 'unsent' && (
                              <button type="button" onPointerDown={() => void send(served.id, served.moves)} className="pressable rounded-md border border-amber px-4 py-1.5 font-bold tracking-[0.12em] text-amber">
                                {t('m4:retry')}
                              </button>
                            )}
                          </>
                        )}
                        <button type="button" disabled={asking || served?.kind === 'sending'} onPointerDown={() => void start()} className="pressable mt-1 rounded-md bg-amber px-5 py-2 font-bold tracking-[0.15em] text-ink disabled:opacity-50">
                          {t('over.again')}
                        </button>
                      </>
                    )
                  )}
                </div>
              )}
            </div>
          </section>

          <aside className="space-y-3">
            <TierLadder highest={view.highest} />
            {own ? <ServerGames games={serverGames} now={now} /> : <RecentGames games={games} now={now} />}
          </aside>
        </div>
      </main>
    </div>
  )
}
