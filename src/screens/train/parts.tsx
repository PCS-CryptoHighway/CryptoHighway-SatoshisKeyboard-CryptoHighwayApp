import type { ReactNode } from 'react'
import { fmtSignedUsd, fmtUsd, type MoneyLang } from '@ch/sk-core/core/format'
import { Info } from '../../components/info/Info'
import { INFO, type InfoId } from '../../content/info'
import { useTranslation } from '../../i18n'
import { currentLang } from '../../i18n/lang'
import type { CampaignState, LessonCard, LessonKind, PlayerState, RoundState, TrainFailure } from '../../api/train'

// TRAIN's shared pieces (iOS SKYuzeyKarti · SKRozet · SKTrainPara · SKTrainZaman · SKTrainHatasi's twins). The one
// conversion here is a unit: whole P1X (1 P1X = 1 cent) → virtual $ (KARAR 52). Nothing is computed.

export const lang = (): MoneyLang => currentLang()
export const usdOf = (p1x: number) => fmtUsd(p1x / 100, lang())
// PnL: +$0.75 · -$0.75 · zero unsigned $0.00 (iOS SKSanalDolar.pnl).
export const pnlOf = (p1x: number) => (p1x === 0 ? fmtUsd(0, lang()) : fmtSignedUsd(p1x / 100, lang()))
export const pnlClass = (p1x: number) => (p1x > 0 ? 'text-data' : p1x < 0 ? 'text-ember' : 'text-amber')

// The candle interval's label (KARAR 58 d): "15m" → EN 15M · TR 15DK; an unknown form stays as it is (no made-up words).
export function intervalLabel(a: string, l: MoneyLang = lang()): string {
  const m = /^(\d+)([smhd])$/.exec(a)
  if (!m) return a
  const tr = l === 'tr'
  const unit = { s: tr ? 'SN' : 'S', m: tr ? 'DK' : 'M', h: tr ? 'SA' : 'H', d: tr ? 'GÜN' : 'D' }[m[2] as 's' | 'm' | 'h' | 'd']
  return m[1] + unit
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

export function Badge({ children, tone = 'dim', dot = false }: { children: ReactNode; tone?: 'dim' | 'amber' | 'live' | 'loss' | 'data'; dot?: boolean }) {
  const c = { dim: 'border-line text-amber-dim', amber: 'border-amber text-amber', live: 'border-amber text-amber', loss: 'border-ember text-ember', data: 'border-data text-data' }[tone]
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold tracking-[0.12em] ${c}`}>
      {dot && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

// A single honest line (iOS SKYuzeyDurumu).
export function Line({ children, tone = 'dim' }: { children: ReactNode; tone?: 'dim' | 'loss' }) {
  return (
    <p role="status" className={`truncate text-xs ${tone === 'loss' ? 'text-ember' : 'text-amber-dim'}`}>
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

export function useTrainWords() {
  const { t } = useTranslation('train')
  return {
    t,
    kind: (k: LessonKind) => t(`kart.tur.${k}`),
    length: (l: LessonCard['length']) => (l ? t('kart.sure', { p1: intervalLabel(l.interval), p2: l.rounds }) : null),
    // One word for the player's state; `devam` = an open campaign; `kilitli` speaks through its condition line.
    playerState: (s: PlayerState) => (s === 'acik' ? t('durum.acik') : s === 'bitti' ? t('durum.bitti') : s === 'devam' ? `${t('etiket.sefer')} · ${t('durum.acik')}` : null),
    round: (s: RoundState) =>
      ({ BEKLIYOR: t('durum.bekliyor'), ACIK: t('durum.acik'), KAPANDI: t('durum.bitti'), KACIRILDI_GECERLI: t('durum.kacirildiGecerli'), KACIRILDI_HATA: t('durum.kacirildiHata'), VOID: t('durum.void') })[s],
    campaign: (s: CampaignState) => ({ ACIK: t('durum.acik'), BITTI: t('durum.bitti'), IFLAS: t('durum.iflas'), VOID: t('durum.void') })[s],
    failure: (f: TrainFailure, lockedCondition: string | null = null) => {
      switch (f) {
        case 'LESSON_LOCKED':
          return lockedCondition ?? t('hata.LESSON_LOCKED')
        case 'MARKET_OFFLINE':
        case 'WINDOW_CLOSED':
        case 'ROUND_CLOSED':
        case 'CAMPAIGN_CLOSED':
        case 'INVALID_DECISION':
          return t(`hata.${f}`)
        case 'notReady':
        case 'notFound':
          return t('kok.kapali')
        case 'closed':
          return t('account:server.closed')
        case 'account':
          return t('account:server.accountRequired')
        default:
          return t('account:server.offline')
      }
    },
  }
}

// Round and campaign badge tones: an open round live, a waiting one amber, an ended one dim; misses and VOID are not
// the player's error (KARAR 9b) → dim, never red. A bust campaign is red.
export const roundTone = (s: RoundState) => (s === 'ACIK' ? 'live' : s === 'BEKLIYOR' ? 'amber' : 'dim') as 'live' | 'amber' | 'dim'
export const campaignTone = (s: CampaignState) => (s === 'ACIK' ? 'live' : s === 'IFLAS' ? 'loss' : 'dim') as 'live' | 'loss' | 'dim'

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
