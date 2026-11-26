// P07 `likidite` — the web twin of iOS SKKalipLikidite (P07-PLAN §3 I-P07a; pilot P07-A017 frame 2, the recognition round).
// The SERVER picks the pairs: the player opens the round (`POST /sefer/:id/tur`, body `{}`), it comes WAITING. Column order is
// ONLY `gorunurDurum.sira` (the shuffled display order; the group order would leak the answer — `Round.symbol` is never
// read). Ladders come from the server's preview (S-P07 (b), every `YENILEME_TUR_MS`, only while the guess stage is on screen
// and the tab in front); the client sums no book and picks no scale (KARAR 61 · T1). A guess is only one of the server's
// `merdiven` steps; LOCK waits until three guesses are set; a pair without a book → LOCK waits + the reason line (KARAR 97).
// LOCK → `POST /tur/:id/karar {tahminler}`: the server locks, waits `KILIT_SN` and fills in one request; meanwhile the
// counter counts to the lock tap + `KILIT_SN`, after it (round OPEN) to the server's `dolumEnErkenMs`; at 0 with no result
// «READING THE BOOK…» (§4 S5). While OPEN the player re-reads `GET /sefer` once a second at most `FILL_POLL_LIMIT` times.
// CLOSED → frame 3 (I-P07b, its own slice) · VOID → one line + NEXT ROUND. A pair whose book did not come is OFFLINE (no old
// book). The web reads the device clock (as every web Train view; iOS reads SKTrainZaman, the server's clock).
import { trainNow } from '../../../core/clock'
import { useEffect, useState } from 'react'
import { fmtNumber, fmtPct, fmtUsdShort } from '@ch/sk-core/core/format'
import { fetchPreview, trainFailure, type Round, type TrainFailure } from '../../../api/train'
import { readPreview } from '../../../api/train/likidite'
import type { LikiditeOnizlemeDto } from '../../../api/train-sozlesme'
import type { FeedStatus } from '../../../sim/prices'
import { useTranslation } from '../../../i18n'
import { currentRound } from '../../../store/sunucu/train'
import { retryAfterMs } from '../chart/sunum'
import { FailureLine, lang, usePatternBadge, useTrainWords } from '../parts'
import type { PatternProps } from '.'
import { PatternSkeleton } from '.'
import { short } from './BreakoutParts'
import { DepthLadder } from './DepthLadder'
import { CONNECT_MS, FILL_POLL_LIMIT, bookLive, counterPhase, p07Badge, guessDigits, guessMemory, localTargetMs, lockBody, readVisible, setupOf, step, waitReason, type Setup } from './liquidity/sunum'

type Preview = LikiditeOnizlemeDto
type Pair = Preview['pariteler'][number]

function useInFront(): boolean {
  const [f, setF] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const on = () => setF(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [])
  return f
}

export function Liquidity({ lesson, campaign, player }: PatternProps) {
  const k = setupOf(lesson.constants)
  if (!k) return <PatternSkeleton />
  const round = currentRound(campaign)
  const g = round && (round.state === 'BEKLIYOR' || round.state === 'ACIK') ? readVisible(round.visible) : null
  return round && g ? <Recognition key={round.id} k={k} round={round} g={g} campaignId={campaign.id} open={campaign.state === 'ACIK'} player={player} /> : <RoundHead k={k} round={round} open={campaign.state === 'ACIK'} player={player} />
}

function Title({ k }: { k: Setup }) {
  const { t } = useTranslation('train')
  return (
    <div className="flex flex-col gap-1">
      <p className="truncate text-sm font-bold text-fg">{t('p07.baslik', { p1: fmtNumber(k.amount, lang(), { min: 0, max: 0 }) })}</p>
      <p className="text-xs text-fg">{t('p07.alt')}</p>
    </div>
  )
}

function Primary({ children, on, busy = false, onClick, testId }: { children: React.ReactNode; on: boolean; busy?: boolean; onClick?: () => void; testId: string }) {
  return (
    <button
      type="button"
      disabled={!on}
      aria-busy={busy}
      onClick={onClick}
      className="flex min-h-11 items-center justify-center rounded-md border border-amber bg-amber/10 px-3 text-xs font-bold tracking-[0.2em] text-amber enabled:hover:bg-amber/20 disabled:opacity-60"
      data-p07-primary={testId}
    >
      {children}
    </button>
  )
}

// No round / round over · PLAY ROUND · NEXT ROUND (VOID: one line above).
function RoundHead({ k, round, open, player }: { k: Setup; round: Round | null; open: boolean; player: PatternProps['player'] }) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  const [busy, setBusy] = useState(false)
  const play = async () => {
    if (busy) return
    setBusy(true)
    setFailure(await player.openRound('likidite', {}))
    setBusy(false)
  }
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-panel p-3" data-train-p07="head">
      <Title k={k} />
      {round?.state === 'VOID' && <p className="text-xs text-gold">{t('p07.void')}</p>}
      {open && (
        <>
          {/* 554 · role 5: the decision's answer sits ABOVE the button. */}
          {failure && (
            <FailureLine failure={failure} tone="loss">
              {w.failure(failure)}
            </FailureLine>
          )}
          <Primary on={!busy && !player.busy} busy={busy} onClick={() => void play()} testId="play">
            {round == null ? t('p07.oyna') : t('p07.sonraki')}
          </Primary>
        </>
      )}
    </div>
  )
}

// The book's own states (a feed state, not visible text: the badge draws the catalog word).
const BOOK_LIVE: FeedStatus = 'live'
const BOOK_OFFLINE: FeedStatus = 'offline'

// Frame 2 · the recognition round.
function Recognition({ k, round, g, campaignId, open, player }: { k: Setup; round: Round; g: NonNullable<ReturnType<typeof readVisible>>; campaignId: string; open: boolean; player: PatternProps['player'] }) {
  const front = useInFront()
  const [guesses, setGuesses] = useState<Record<string, number>>(() => guessMemory.read(round.id))
  const [preview, setPreview] = useState<Preview | null>(null)
  const [lockAt, setLockAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<TrainFailure | null>(null)
  // X252 · X302: the book's own state from the preview (live / offline); null until the first answer. Keyed by round.id
  // (the parent), so a new round starts from null — the old round's state is never carried.
  const [book, setBook] = useState<FeedStatus | null>(null)
  const guessStage = round.state === 'BEKLIYOR' && g.asama === 'tahmin'
  // After the lock the guesses are the SERVER's (`gorunurDurum.tahminler`); before, the player's own pick.
  const shown = guessStage ? guesses : (g.tahminler ?? {})
  const withBook = new Set((preview?.pariteler ?? []).filter((p) => p.defter != null).map((p) => p.sembol))
  // X302: before the first answer (or failure, or the connect limit) a missing book is CONNECTING, not OFFLINE.
  const connecting = guessStage && preview == null && book == null
  const wait = waitReason(g.sira, shown, withBook, g.merdiven, connecting)
  usePatternBadge(p07Badge({ roundOn: true, guessing: guessStage && lockAt == null, book, previewShown: preview != null }))
  const pick = (s: string, b: number) => {
    const next = { ...guesses, [s]: b }
    setGuesses(next)
    guessMemory.write(round.id, next)
  }

  // The preview rhythm: every `YENILEME_TUR_MS`; errors space out (429 waits one tick); a permanent one ends it; the lock
  // stops it (409 WINDOW_CLOSED = locked, the sale runs: the book stays, OFFLINE is not said).
  const previewOn = guessStage && front && lockAt == null && open
  useEffect(() => {
    // X302: a request that cannot go out (campaign not open) does not hang on CONNECTING — honestly OFFLINE.
    if (guessStage && lockAt == null && !open) setBook((b) => b ?? BOOK_OFFLINE)
  }, [guessStage, lockAt, open])
  useEffect(() => {
    if (!previewOn) return
    const c = new AbortController()
    // X302: no first answer within the MARKETS connect limit → OFFLINE.
    const limit = window.setTimeout(() => setBook((b) => b ?? BOOK_OFFLINE), CONNECT_MS)
    let timer: number | null = null
    let failures = 0
    const run = async () => {
      const r = await fetchPreview(campaignId, {}, readPreview, c.signal)
      if (c.signal.aborted) return
      if (r.ok) {
        setPreview(r.data)
        setBook(bookLive(new Set(r.data.pariteler.filter((p) => p.defter != null).map((p) => p.sembol)), r.data.pariteler.map((p) => p.sembol)) ? BOOK_LIVE : BOOK_OFFLINE)
        failures = 0
      } else {
        const f = trainFailure(r)
        if (f === 'WINDOW_CLOSED') return
        setPreview(null)
        setBook(BOOK_OFFLINE)
        if (f === 'account' || f === 'notFound' || f === 'closed' || f === 'CAMPAIGN_CLOSED' || f === 'notReady') return
        failures = r.status === 429 ? 0 : failures + 1
      }
      const wait = failures === 0 ? k.refreshMs : Math.max(k.refreshMs, retryAfterMs('error', failures) ?? k.refreshMs)
      timer = window.setTimeout(() => void run(), wait)
    }
    void run()
    return () => {
      c.abort()
      window.clearTimeout(limit)
      if (timer != null) window.clearTimeout(timer)
    }
  }, [previewOn, campaignId, k.refreshMs])

  // After the lock (fill ≈ 3–5 s): the player's `GET /sefer` once a second, at most FILL_POLL_LIMIT times; a failed read
  // or leaving the tab ends it.
  const pollOn = !guessStage && front
  useEffect(() => {
    if (!pollOn) return
    let n = 0
    let stopped = false
    const id = window.setInterval(() => {
      if (stopped) return
      n += 1
      if (n >= FILL_POLL_LIMIT) window.clearInterval(id)
      void player.refresh().then((ok) => {
        if (!ok) {
          stopped = true
          window.clearInterval(id)
        }
      })
    }, 1_000)
    return () => {
      stopped = true
      window.clearInterval(id)
    }
  }, [pollOn, round.id])

  const lock = async () => {
    const body = lockBody(g.sira, guesses, g.merdiven)
    if (busy || !body) return
    setBusy(true)
    setLockAt(trainNow())
    const f = await player.decide(round.id, { tahminler: body })
    setLockAt(null)
    setBusy(false)
    setFailure(f)
    if (f == null) guessMemory.clear(round.id)
  }

  const target = lockAt != null ? localTargetMs(lockAt, k.lockSec) : !guessStage ? g.dolumEnErkenMs : null
  return <RoundView k={k} g={g} preview={preview} guesses={shown} pickOn={guessStage && !busy} onPick={pick} failure={failure} lockShown={guessStage && lockAt == null} lockOn={wait == null && !busy && !player.busy} busy={busy} onLock={() => void lock()} targetMs={target} connecting={connecting} />
}

// Frame 2 as drawn: what the round's state says, nothing fetched here (the vitrin draws it from the iOS fixture).
export function RoundView({ k, g, preview, guesses, pickOn, onPick, failure, lockShown, lockOn, busy, onLock, targetMs, connecting = false }: { k: Setup; g: NonNullable<ReturnType<typeof readVisible>>; preview: Preview | null; guesses: Readonly<Record<string, number>>; pickOn: boolean; onPick: (symbol: string, step: number) => void; failure: TrainFailure | null; lockShown: boolean; lockOn: boolean; busy: boolean; onLock: () => void; targetMs: number | null; connecting?: boolean }) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const withBook = new Set((preview?.pariteler ?? []).filter((p) => p.defter != null).map((p) => p.sembol))
  const wait = waitReason(g.sira, guesses, withBook, g.merdiven, connecting)
  return (
    <div className="relative flex flex-col gap-2 rounded-lg border border-line bg-panel p-3" data-train-p07="round" data-p07-book={bookLive(withBook, g.sira) ? 'all' : 'missing'}>
      <Title k={k} />
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${g.sira.length}, minmax(0, 1fr))` }}>
        {g.sira.map((s) => (
          <GuessColumn key={s} symbol={s} pair={preview?.pariteler.find((p) => p.sembol === s) ?? null} scale={preview?.olcek ?? null} steps={g.merdiven} guess={guesses[s] ?? null} on={pickOn} pick={(b) => onPick(s, b)} connecting={connecting} />
        ))}
      </div>
      <p className="text-xs text-amber-dim">{t('p07.merdivenNotu', { p1: fmtNumber(k.amount, lang(), { min: 0, max: 0 }) })}</p>
      <p className="text-xs text-amber-dim">{t('p07.ipucu')}</p>
      {failure && (
        <FailureLine failure={failure} tone={failure === 'INVALID_DECISION' ? 'loss' : 'dim'}>
          {w.failure(failure)}
        </FailureLine>
      )}
      {lockShown ? (
        <>
          {/* iOS: a missing guess says how many to set (the plural iOS line, trainScreen mirror of sk.train.p07.tahminGir). */}
          <Primary on={lockOn} busy={busy} onClick={onLock} testId="lock">
            {wait === 'missingGuess' ? t('trainScreen:p07.tahminGir', { count: g.sira.length }) : t('p07.kilitle')}
          </Primary>
          {wait === 'offline' && <p className="text-xs text-gold" data-p07-reason>{t('p07.cevrimdisi')}</p>}
          {/* X302: the MARKETS badge's word (Server rozet.json `baglaniyor`), muted. */}
          {wait === 'connecting' && <p className="text-xs text-amber-faint" data-p07-reason="connecting">{t('terminalScreen:feed.connecting')}</p>}
        </>
      ) : (
        <Primary on={false} busy testId="selling">
          {t('p07.satiliyor')}
        </Primary>
      )}
      {targetMs != null && <Counter targetMs={targetMs} />}
    </div>
  )
}

// Pilot `.kol`: one pair. No pair / no book → the ladder OFFLINE (X302: CONNECTING before the first answer), ▲▼ and the tap off. `on == false` (after the lock) →
// the guess stays visible and does not change.
function GuessColumn({ symbol, pair, scale, steps, guess, on, pick, connecting = false }: { symbol: string; pair: Pair | null; scale: Preview['olcek'] | null; steps: readonly number[]; guess: number | null; on: boolean; pick: (b: number) => void; connecting?: boolean }) {
  const { t } = useTranslation('train')
  const l = lang()
  const book = pair?.defter ?? null
  const can = on && book != null
  const stepKey = (sign: string, dir: 1 | -1) => (
    <button
      type="button"
      disabled={!can}
      onClick={() => {
        const b = step(guess, dir, steps)
        if (b != null) pick(b)
      }}
      aria-label={dir > 0 ? t('p07.daha') : t('p07.dahaAz')}
      className="flex min-h-8 items-center justify-center rounded border border-line text-[10px] font-bold text-data disabled:opacity-40"
      data-p07-step={dir > 0 ? 'up' : 'down'}
    >
      {sign}
    </button>
  )
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md bg-panel2 p-1.5" data-p07-column={symbol}>
      <p className="truncate text-xs">
        <span className="text-fg">{short(symbol)}</span>
        <span className="text-amber-dim">/USDT</span>
      </p>
      <p className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p07.hacim')}</p>
      <p className="truncate text-xs tabular-nums text-fg">{pair?.hacim ? fmtUsdShort(pair.hacim.hacimUsd, l) : '—'}</p>
      <DepthLadder points={book?.cizgi ?? null} scale={scale} guess={guess} onPick={can ? (b) => steps.includes(b) && pick(b) : undefined} connecting={connecting} />
      <p className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p07.tahmin')}</p>
      {stepKey('▲', 1)}
      <p className={`truncate text-center text-lg font-bold tabular-nums ${guess == null ? 'text-amber-dim' : 'text-gold'}`} data-p07-guess-text>
        {guess == null ? '?' : fmtPct(-guess, l, guessDigits(guess))}
      </p>
      {stepKey('▼', -1)}
      <p className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{t('p07.gercek')}</p>
      <p className="truncate text-center text-xs text-amber-dim">—</p>
    </div>
  )
}

// Pilot `#t-sayac`: after the lock, «SELLING INTO THE BOOK IN 3 → 0»; at 0 with no result «READING THE BOOK…» alone (no
// hanging title, d3 N1); the card is opaque so the columns' words do not bleed into it (d3 W2).
function Counter({ targetMs }: { targetMs: number }) {
  const { t } = useTranslation('train')
  const [now, setNow] = useState(() => trainNow())
  useEffect(() => {
    const id = window.setInterval(() => setNow(trainNow()), 250)
    return () => window.clearInterval(id)
  }, [])
  const p = counterPhase(targetMs - now)
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-ink/85 p-3" data-p07-counter={p.kind}>
      <div className="flex w-full max-w-[300px] flex-col items-center gap-1.5 rounded-lg border border-line bg-panel p-3 text-center">
        {p.kind === 'counting' ? (
          <>
            <p className="text-[10px] tracking-[0.15em] text-amber-dim">{t('p07.sayac')}</p>
            <p className="text-2xl font-bold tabular-nums text-fg">{String(p.n)}</p>
          </>
        ) : (
          <p className="text-lg font-bold text-fg">{t('p07.okunuyor')}</p>
        )}
        <p className="text-xs text-amber-dim">{t('p07.sayacNotu')}</p>
      </div>
    </div>
  )
}
