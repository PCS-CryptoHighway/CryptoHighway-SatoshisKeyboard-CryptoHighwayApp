// P07 mini ladder (iOS SKDefterMerdiveni · pilot P07-A017 `mini(cv, sym)`): the bids below mid, log-x, a DEPTH drawing,
// not a price chart — SVG, no chart library (KARAR 142's written exception «the liquidity ladder is a depth drawing»; iOS
// SwiftUI Canvas). Every position is the SERVER'S (S-P07 preview `olcek` + `cizgi`, in [0, 1]); this only places them in its
// box (liquidity/sunum.ts `place`): the cumulative bid stair (data), the dashed `TUTAR` line (amber), the guess line (amber),
// the grid at the server's labels. `points == null` → the server sent no book: «OFFLINE», no old book is drawn; X302: while
// the round waits for its FIRST preview answer (`connecting`, iOS `SKDefterMerdiveni.baglaniyor`) the missing book is
// «CONNECTING» (the MARKETS badge's word `sk.rozet.baglaniyor` = terminalScreen `feed.connecting`, muted), not OFFLINE. A tap →
// the nearest step's percent. Hidden from screen readers: the column's ▲▼ buttons are the accessible path.
import { useEffect, useRef, useState } from 'react'
import type { LikiditeOnizlemeDto } from '../../../api/train-sozlesme'
import { useTranslation } from '../../../i18n'
import { palette } from '../../../theme/palette'
import { lang } from '../parts'
import { ENDS_ONLY_BELOW, LADDER_AXIS_STRIP, LADDER_HEIGHT, axisLabel, axisLabelPick, nearestStep, place, stepX } from './liquidity/sunum'

export type Scale = LikiditeOnizlemeDto['olcek']
export type LadderPoint = { x: number; y: number }

export function DepthLadder({ points, scale, guess = null, onPick, connecting = false }: { points: readonly LadderPoint[] | null; scale: Scale | null; guess?: number | null; onPick?: (yuzde: number) => void; connecting?: boolean }) {
  const { t } = useTranslation('train')
  const host = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = host.current
    if (!el) return
    setW(el.clientWidth)
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const h = Math.max(0, LADDER_HEIGHT - LADDER_AXIS_STRIP)
  const steps = scale?.basamaklar ?? []
  const labels = scale?.etiketler ?? []
  const last = labels[labels.length - 1]
  const shown = scale ? axisLabelPick(labels.length, w, ENDS_ONLY_BELOW).map((i) => labels[i]!) : []
  const tutarY = scale ? place(0, scale.tutarY, w, h).y : null
  const stair = points && points.length ? points.map((p) => place(p.x, p.y, w, h)).map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ') : null
  const gx = guess != null ? stepX(guess, steps) : null
  const guessX = gx != null ? place(gx, 0, w, h).x : null
  const pick = (clientX: number) => {
    const el = host.current
    if (!onPick || !el || points == null || !(w > 0)) return
    const b = nearestStep((clientX - el.getBoundingClientRect().left) / w, steps)
    if (b != null) onPick(b)
  }
  return (
    <div ref={host} aria-hidden className={`relative w-full ${onPick && points ? 'cursor-pointer' : ''}`} style={{ height: LADDER_HEIGHT }} onClick={(e) => pick(e.clientX)} data-p07-ladder={points ? 'book' : connecting ? 'connecting' : 'none'}>
      {w > 0 && (
        <svg width={w} height={h} className="absolute left-0 top-0 overflow-visible">
          {scale && labels.map((e) => {
            const x = place(e.x, 0, w, h).x
            return <line key={`g${e.yuzde}`} x1={x} x2={x} y1={0} y2={h} stroke={palette.line} strokeWidth={1} />
          })}
          {tutarY != null && <line x1={0} x2={w} y1={tutarY} y2={tutarY} stroke={palette.gold} strokeWidth={1} strokeDasharray="3 3" data-p07-amount />}
          {stair && <path d={stair} fill="none" stroke={palette.data} strokeWidth={1.5} data-p07-stair />}
          {guessX != null && <line x1={guessX} x2={guessX} y1={0} y2={h} stroke={palette.gold} strokeWidth={2} data-p07-guess />}
        </svg>
      )}
      {points == null && connecting && <span className="absolute left-1 top-1 whitespace-nowrap text-[10px] font-bold tracking-[0.12em] text-amber-faint" data-p07-ladder-state="connecting">{t('terminalScreen:feed.connecting')}</span>}
      {points == null && !connecting && <span className="absolute left-1 top-1 whitespace-nowrap text-[10px] font-bold tracking-[0.12em] text-gold" data-p07-ladder-state="offline">{t('p07.cevrimdisiKisa')}</span>}
      {w > 0 &&
        shown.map((e) => (
          <span key={`l${e.yuzde}`} className="absolute -translate-x-1/2 whitespace-nowrap text-[9px] tabular-nums text-amber-dim" style={{ left: Math.min(w - 2, Math.max(2, place(e.x, 0, w, h).x)), top: h + 1 }}>
            {axisLabel(e.yuzde, e.yuzde === last?.yuzde, lang())}
          </span>
        ))}
    </div>
  )
}
