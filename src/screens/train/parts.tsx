import { createContext, useContext, useEffect, type ReactNode } from 'react'
import type { FeedStatus } from '../../sim/prices'
import { fmtNumber, fmtSignedUsd, fmtUsd, type MoneyLang } from '@ch/sk-core/core/format'
import { Info } from '../../components/info/Info'
import { INFO, type InfoId } from '../../content/info'
import { i18n, useTranslation } from '../../i18n'
import { currentLang } from '../../i18n/lang'
import { isHata409, type CampaignState, type LessonCard, type LessonDetail, type LessonKind, type PlayerState, type RoundState, type TrainFailure } from '../../api/train'
import { tpSlPlayable } from './patterns/tp-sl-tur/kip'
import { zamanaYaymaPlayable } from './patterns/zamana-yayma/kip'
import { AccountGate } from '../../components/wallet/AccountGate'

// TRAIN's shared pieces (iOS SKYuzeyKarti · SKRozet · SKTrainPara · SKTrainZaman · SKTrainHatasi's twins). The one
// conversion here is a unit: whole P1X (1 P1X = 1 cent) → virtual $ (KARAR 52). Nothing is computed.

export const lang = (): MoneyLang => currentLang()
// The unit alone (whole P1X → virtual $), for a pure layer that formats in a given language.
export const dollarsOf = (p1x: number) => p1x / 100
export const usdOf = (p1x: number) => fmtUsd(p1x / 100, lang())
// PnL: +$0.75 · -$0.75 · zero unsigned $0.00 (iOS SKSanalDolar.pnl).
export const pnlOf = (p1x: number) => (p1x === 0 ? fmtUsd(0, lang()) : fmtSignedUsd(p1x / 100, lang()))
// X174 (iOS skParaYonRengi · RN X173): a signed amount's direction role — plus veri (text-data) · minus zarar (text-ember) ·
// a value that prints zero at two digits soluk (text-amber-dim), never the gain colour. Read from the digits it prints
// (whole P1X: only 0 is zero; an R multiple: |R| < 0.005), never from a raw sign alone.
export const pnlClass = (p1x: number) => (!/[1-9]/.test(fmtNumber(Math.abs(p1x), 'en', { min: 2, max: 2 })) ? 'text-amber-dim' : p1x > 0 ? 'text-data' : 'text-ember')
// X174 (iOS SKTrainRolSunum.seviyeRolu): a price level's role — entry veri · TP amber (text-gold) · SL zarar. A level row
// (SL / TP with the money it would make) takes the level's colour, not the money's direction.
export const LEVEL_CLASS = { giris: 'text-data', tp: 'text-gold', sl: 'text-ember' } as const

// The candle interval's label (KARAR 58 d, iOS SKTrainZaman.aralik): "15m" → EN 15M, the unit word from the catalog
// (trainScreen:unit.*); an unknown form stays as it is (no made-up words).
export function intervalLabel(a: string, l: MoneyLang = lang()): string {
  const m = /^(\d+)([smhd])$/.exec(a)
  if (!m) return a
  return i18n.t(`trainScreen:unit.${m[2]}`, { n: m[1], lng: l })
}

// ⓘ id of a lesson (Server page `train.ders.p01`); not in the catalog → no ⓘ is drawn.
export const lessonInfoId = (id: string): InfoId | undefined => {
  const k = `train.ders.${id.toLowerCase()}`
  return k in INFO ? (k as InfoId) : undefined
}

// One section card: label (+ ⓘ) on the left, an optional badge on the right.
export function Card({ label, info, badge, children, dense = false, className = '' }: { label?: ReactNode; info?: InfoId; badge?: ReactNode; children: ReactNode; dense?: boolean; className?: string }) {
  return (
    <section className={`rounded-lg border border-line bg-panel ${dense ? 'p-2' : 'p-3'} ${className}`}>
      {(label || badge) && (
        <h2 className="mb-2 flex items-center gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
          <span className="min-w-0 truncate">{label}</span>
          {info && <Info id={info} />}
          <span className="ml-auto shrink-0">{badge}</span>
        </h2>
      )}
      {children}
    </section>
  )
}

export function Badge({ children, tone = 'dim', dot = false }: { children: ReactNode; tone?: 'dim' | 'amber' | 'on' | 'loss' | 'up'; dot?: boolean }) {
  const c = { dim: 'border-line text-amber-dim', amber: 'border-amber text-amber', on: 'border-amber text-amber', loss: 'border-ember text-ember', up: 'border-data text-data' }[tone]
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] ${c}`}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

// A failure's line; the account failure is the door to the account (X84).
export function FailureLine({ failure, tone, children }: { failure: string; tone?: 'dim' | 'loss'; children: ReactNode }) {
  return failure === 'account' ? <AccountGate line={children} className="text-xs" /> : <Line tone={tone}>{children}</Line>
}

// A single honest line (iOS SKYuzeyDurumu): it WRAPS, as iOS breaks long sentences. X175: the 429 line («Too many
// attempts. Give it a minute and try again.») was cut at 375 px — a failure the player cannot read is not said.
export function Line({ children, tone = 'dim' }: { children: ReactNode; tone?: 'dim' | 'loss' }) {
  return (
    <p role="status" className={`text-xs break-words ${tone === 'loss' ? 'text-ember' : 'text-amber-dim'}`}>
      {children}
    </p>
  )
}

// Label left, value right, one line (iOS SKKarneSatiri · SKKotasyonSatiri).
export function Row({ label, value, valueClass = 'text-amber', big = false }: { label: ReactNode; value?: ReactNode; valueClass?: string; big?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="min-w-0 truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</span>
      <span className="flex-1" />
      {value != null && value !== '' && <span className={`shrink-0 tabular-nums ${big ? 'text-lg font-bold' : 'text-xs'} ${valueClass}`}>{value}</span>}
    </div>
  )
}

// A value this build doesn't know: the card stays, the word is a dash (RN X66, iOS I-P09c).
export const UNKNOWN_WORD = '—'
// The patterns this build can play (patterns/index.tsx PATTERN_VIEWS; w-train-x81 holds them equal). Without a view every
// START is closed: a campaign the player cannot play is not opened on the server.
export const PLAYABLE_PATTERNS: readonly string[] = ['sinyal-seferi', 'tp-sl-tur', 'cagri', 'bolge', 'zamana-yayma', 'likidite', 'tasfiye', 'rejim']
export const playablePattern = (p: string) => PLAYABLE_PATTERNS.includes(p)
// The player's START (it has the lesson's constants): `tp-sl-tur` carries four lessons and plays only the kips written
// (tp-sl-tur/kip.ts PLAYABLE_KIPS), read from the constants, never the name (KARAR 149). A list card has no constants: it
// goes by the pattern, and the player says the rest. `cagri` plays P03 only (iOS SKKalipCagri.oynanirMi: its keys are P03's
// fixed choices; another lesson on the pattern is the honest skeleton, sk_train_guard T7c). `zamana-yayma` plays its P06 kip only
// (zamana-yayma/kip.ts, by the constants: P14 waits for its own slice).
export const cagriPlayable = (lessonId: string) => lessonId === 'P03'
export const playableLesson = (l: Pick<LessonDetail, 'id' | 'pattern' | 'constants'>) =>
  playablePattern(l.pattern) && (l.pattern !== 'tp-sl-tur' || tpSlPlayable(l.constants)) && (l.pattern !== 'cagri' || cagriPlayable(l.id)) && (l.pattern !== 'zamana-yayma' || zamanaYaymaPlayable(l.constants))

export function useTrainWords() {
  const { t } = useTranslation('train')
  return {
    t,
    kind: (k: LessonKind) => (['KARAR', 'ALGI', 'BILGI'].includes(k) ? t(`kart.tur.${k}`) : UNKNOWN_WORD),
    length: (l: LessonCard['length']) => (l ? t('kart.sure', { p1: intervalLabel(l.interval), p2: l.rounds, count: l.rounds }) : null),
    // One word for the player's state; `devam` = an open campaign; `kilitli` speaks through its condition line.
    playerState: (s: PlayerState) => (s === 'acik' ? t('durum.acik') : s === 'bitti' ? t('durum.bitti') : s === 'devam' ? `${t('etiket.sefer')} · ${t('durum.acik')}` : null),
    round: (s: RoundState): string =>
      (({ BEKLIYOR: t('durum.bekliyor'), ACIK: t('durum.acik'), KAPANDI: t('durum.bitti'), KACIRILDI_GECERLI: t('durum.kacirildiGecerli'), KACIRILDI_HATA: t('durum.kacirildiHata'), VOID: t('durum.void') , SURESI_DOLDU: t('durum.suresiDoldu') } as Record<string, string>)[s] ?? UNKNOWN_WORD),
    campaign: (s: CampaignState): string => ({ ACIK: t('durum.acik'), BITTI: t('durum.bitti'), IFLAS: t('durum.iflas'), VOID: t('durum.void'), SURESI_DOLDU: t('durum.suresiDoldu') } as Record<string, string>)[s] ?? UNKNOWN_WORD,
    failure: (f: TrainFailure, lockedCondition: string | null = null) => {
      if (f === 'LESSON_LOCKED') return lockedCondition ?? t('hata.LESSON_LOCKED')
      // X175: every named 409 (api/train.ts HATA_409) and the 400 INVALID_DECISION say their own catalogue line.
      if (isHata409(f) || f === 'INVALID_DECISION') return t(`hata.${f}`)
      switch (f) {
        case 'notReady':
        case 'notFound':
          return t('kok.kapali')
        case 'closed':
          return t('account:server.closed')
        case 'account':
          return t('account:server.accountRequired')
        // X175: the iOS catalog lines (errors.backend.rateLimited · errors.http.badRequest), byte-pinned in w-train-p09 T3.
        case 'limited':
          return t('trainScreen:rateLimited')
        case 'refused':
          return t('trainScreen:requestRefused')
        default:
          return t('account:server.offline')
      }
    },
  }
}

// Round and campaign badge tones: an open round live, a waiting one amber, an ended one dim; misses and VOID are not
// the player's error (KARAR 9b) → dim, never red. A bust campaign is red.
// X275 (iOS SKTrainRolSunum.turSirasi, orkestra b194c933): the n of «ROUND n / target» is the round the player is IN —
// finished rounds (the server's `bitenTur`, KAPANDI only) + 1 while one is running (ACIK or BEKLIYOR alike: a P07 guess
// round and a P05 signal round open BEKLIYOR); missed / VOID rounds are not counted; never past the target (539 D2 «6 / 5»).
export function turSirasi(finished: number, running: boolean, target: number | null): number {
  const n = Math.max(0, finished) + (running ? 1 : 0)
  return target == null ? n : Math.min(n, target)
}

// X275 (iOS SKTrainRolSunum.karneTurNo): a closed round's scorecard number from the SAME rule as the strip — the KAPANDI
// rounds up to and including it. Not `round.seq`: the server's `sira = max + 1`, a VOID round spends a seq too.
export const karneTurNo = (closedSeqs: readonly number[], seq: number, target: number | null): number =>
  turSirasi(closedSeqs.filter((s) => s <= seq).length, false, target)

// KARAR 97 Ek 1 · X252 (iOS `preference(key: SKKalipCanliDurumu)`): a pattern tells the player's live badge the state of
// the NUMBER ON ITS SCREEN (live · lastTrade · connecting · offline); null = the pattern has no number on screen and the
// badge reads the feed. The player owns the state; a pattern only reports it while it is mounted (unmount → null, so an
// old round's LIVE is never carried).
export const PatternBadgeContext = createContext<(s: FeedStatus | null) => void>(() => {})
export function usePatternBadge(s: FeedStatus | null) {
  const set = useContext(PatternBadgeContext)
  useEffect(() => {
    set(s)
    return () => set(null)
  }, [s, set])
}

export const roundTone = (s: RoundState) => (s === 'ACIK' ? 'on' : s === 'BEKLIYOR' ? 'amber' : 'dim') as 'on' | 'amber' | 'dim'
export const campaignTone = (s: CampaignState) => (s === 'ACIK' ? 'on' : s === 'IFLAS' ? 'loss' : 'dim') as 'on' | 'loss' | 'dim'

// The education line every Train page ends with (iOS: the same role on root, list and player).
export function EducationLine() {
  const { t } = useTranslation('train')
  return <Line>{t('kok.apple')}</Line>
}

// Remaining time as m:ss (h:mm:ss past an hour); below zero 0:00.
export function fmtLeft(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
