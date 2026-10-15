import { useState } from 'react'
import { fmtInt, fmtNum } from '@ch/sk-core/core/format'
import type { ApiFailure } from '../../api/client'
import { p1xToUsd } from '../../api/coins'
import type { TycoonClaim, TycoonPreview } from '../../api/tycoon'
import { play } from '../../fx/audio'
import { emitAt } from '../../fx/particles'
import { useTranslation } from '../../i18n'
import { currentLang } from '../../i18n/lang'
import { ServerLine } from '../../screens/forge/ServerLine'
import type { Answer } from '../../store/sunucu/ekonomi'
import { claimLaserYield, laserYieldView, refreshLaserPreview, useLaser, useLaserPreview, type LaserStatus } from '../../store/sunucu/tycoon'
import { WalletSheet } from './WalletSheet'

// LFA Laser's Server layer on the web (Web Blok 349 · DERSLER KARAR 112 D-3): the passive harvest card, the same card
// as iOS LFALaserView's harvest card and RN 340 LaserYieldCard. It stands on the wallet page because the harvest is
// paid into that page's virtual $ balance; the web has no LFA Laser screen, and its /lfk page's laser targets are the
// SK LFK reflex run, another product (KARAR 113 D9/D10: one word, two things, is split, not fused).
//   Every number is the Server's preview (GET /v3/tycoon/overload/preview): what was built, the rate, the cap.
//   Unreadable → the OFFLINE badge, no number, CLAIM closed. canClaim:false → the amount stays and KARAR 36's one text
//   stands where CLAIM would (KARAR 53 d/e), opening the connect sheet; a 403 on CLAIM opens it too.
//   The chime only for claimed:true, with the Server's amount (KARAR 73: no celebration before the money lands).
export function LaserYieldCard() {
  const preview = useLaserPreview()
  const last = useLaser((s) => s.last)
  const busy = useLaser((s) => s.busy)
  return <LaserYieldCardView preview={preview} last={last} busy={busy} />
}

// The card as drawn from what the store holds (separate so it can be drawn from a given answer: a server render reads a
// store's initial state, not the one a test sets).
export function LaserYieldCardView({ preview, last, busy }: { preview: Answer<TycoonPreview> | undefined; last: TycoonClaim | null; busy: boolean }) {
  const { t } = useTranslation('account')
  const [failure, setFailure] = useState<{ reason: ApiFailure; code?: string } | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const lang = currentLang()
  const v = laserYieldView(preview, last)
  const usd = (p1x: string) => p1xToUsd(BigInt(p1x), lang)
  const hours = (n: number, digits: 0 | 1) => t('lfa.laser.hours', { n: digits === 0 ? fmtInt(Math.floor(n), lang) : fmtNum(n, lang, 1) })
  const statusLine = (s: LaserStatus) =>
    s.kind === 'ready' ? t('lfa.laser.status.ready') : s.kind === 'none' ? t('lfa.laser.status.none') : t('lfa.laser.status.capped', { count: Math.floor(s.hours) })

  const claim = async (el: HTMLElement) => {
    setFailure(null)
    const r = await claimLaserYield()
    if (r.kind === 'claimed') {
      play('chime', { gain: 0.7 })
      emitAt(el, 'keycap', 26, 1)
    } else if (r.kind === 'link') setLinkOpen(true)
    else if (r.kind === 'failed') setFailure({ reason: r.reason, ...(r.code ? { code: r.code } : {}) })
  }

  const open = v.button === 'open' && !busy
  const result = last?.claimed ? last : null

  return (
    <section data-laser-yield className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="flex items-center justify-between gap-2 text-[10px] tracking-[0.25em] text-amber-dim">
        <span>{t('lfa.laser.yieldTitle')}</span>
        {v.offline && <span className="rounded-sm border border-ember px-1 text-[9px] font-bold tracking-[0.15em] text-ember">{t('terminalScreen:feed.offline')}</span>}
      </p>

      {v.pendingP1x != null ? (
        <p className="mt-1 text-2xl font-bold tabular-nums text-amber">{usd(v.pendingP1x)}</p>
      ) : v.asking ? (
        <p className="mt-1 text-2xl font-bold text-amber-faint">—</p>
      ) : null}

      {v.rateP1x != null && /[1-9]/.test(v.rateP1x) && (
        <p className="mt-0.5 text-[11px] tabular-nums text-data/80">
          {t('lfa.laser.rate', { rate: usd(v.rateP1x) })}
          {v.maxHours != null && <span className="opacity-60">{` · ${hours(v.maxHours, 0)}`}</span>}
        </p>
      )}

      {result ? (
        <dl className="mt-2 grid grid-cols-2 gap-2 text-center tabular-nums">
          <div>
            <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('lfa.laser.offlineHours')}</dt>
            <dd className="text-base font-bold text-amber">{hours(result.offlineHours, 1)}</dd>
          </div>
          <div>
            <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('lfa.laser.p1xEarned')}</dt>
            <dd className="text-base font-bold text-data">{`+${usd(result.amount)}`}</dd>
          </div>
        </dl>
      ) : v.status ? (
        <p className="mt-2 text-amber-dim">{statusLine(v.status)}</p>
      ) : null}

      {v.button === 'wall' ? (
        <button
          type="button"
          data-laser-wall
          onPointerDown={() => setLinkOpen(true)}
          className="pressable mt-2 flex w-full items-center gap-2 rounded-md border border-amber/60 px-3 py-2 text-left text-amber"
        >
          <span className="min-w-0 flex-1">{t('terminal:hata.hesapBagla')}</span>
          <span aria-hidden="true">›</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={!open}
          data-laser-claim={open ? 'open' : 'closed'}
          onPointerDown={(e) => {
            if (open) void claim(e.currentTarget)
          }}
          className="pressable mt-2 w-full rounded-md border border-amber bg-amber/10 px-2 py-2 text-[11px] font-bold tracking-[0.2em] text-amber disabled:border-line disabled:bg-transparent disabled:text-amber-dim"
        >
          {t('lfa.laser.claim')}
        </button>
      )}

      {failure && <ServerLine failure={failure} className="mt-2" />}

      <WalletSheet
        open={linkOpen}
        onOpenChange={setLinkOpen}
        onConnected={() => {
          setLinkOpen(false)
          void refreshLaserPreview()
        }}
      />
    </section>
  )
}
