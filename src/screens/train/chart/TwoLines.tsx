// Two-line mode (iOS SKTrainGrafigi+IkiCizgi, P10 «Correlation»): two coins' normalised close lines (first = 100, the
// SERVER divides; KARAR 61) with a dashed vertical at the start of each window and its day label below. SVG, no chart
// library, no source of its own: the data is the server's preview, OFFLINE only fades it.
import { fmtInt } from '@ch/sk-core/core/format'
import { useTranslation } from '../../../i18n'
import { normalizeLang } from '../../../i18n/lang'
import { alpha, palette } from '../../../theme/palette'
import { FADED_OPACITY, twoLineScale, twoLineX, twoLineY } from './sunum'

export type TwoLinesData = { t: readonly number[]; a: readonly number[]; b: readonly number[]; verticals: readonly { day: number; timeMs: number }[] }

const HEIGHT = 240
const LABEL_ROW = 16

export function TwoLines({ data, titleA, titleB, offline = false, className = '' }: { data: TwoLinesData; titleA: string; titleB: string; offline?: boolean; className?: string }) {
  const lang = normalizeLang(useTranslation().i18n.language)
  const width = 1000
  const height = HEIGHT - 20 - LABEL_ROW
  const scale = twoLineScale(data.t, data.a, data.b, width, height)
  const colorA = palette.chart.up
  const colorB = alpha(palette.chart.up, 0.5)
  const path = (s: readonly number[]) => (scale ? data.t.map((t, i) => `${i ? 'L' : 'M'}${twoLineX(scale, t).toFixed(1)} ${twoLineY(scale, s[i]!).toFixed(1)}`).join(' ') : '')
  return (
    <div className={`flex w-full flex-col gap-1 ${className}`} style={{ height: HEIGHT, opacity: offline ? FADED_OPACITY * 0.75 : 1 }} data-train-two-lines={scale ? 'on' : 'empty'}>
      <div className="flex gap-3 text-[10px] uppercase tracking-[0.15em] text-amber-dim" lang={lang}>
        <span className="flex items-center gap-1"><i className="inline-block h-[3px] w-[14px] rounded-full" style={{ background: colorA }} />{titleA}</span>
        <span className="flex items-center gap-1"><i className="inline-block h-[3px] w-[14px] rounded-full" style={{ background: colorB }} />{titleB}</span>
      </div>
      <div className="relative min-h-0 flex-1">
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="absolute inset-x-0 top-0" style={{ height: `calc(100% - ${LABEL_ROW}px)`, width: '100%' }} aria-label={`${titleA} · ${titleB}`}>
          {scale &&
            data.verticals.map((v) => {
              const x = twoLineX(scale, v.timeMs)
              return <line key={v.day} x1={x} x2={x} y1={0} y2={height} stroke={palette.chart.text} strokeWidth={1} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            })}
          {scale && <path d={path(data.a)} fill="none" stroke={colorA} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
          {scale && <path d={path(data.b)} fill="none" stroke={colorB} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />}
        </svg>
        {/* Day labels in HTML, so the stretched SVG never squeezes the digits (pilot `drawChart` :529 labels under the line). */}
        {scale &&
          data.verticals.map((v) => (
            <span key={v.day} className="absolute bottom-0 -translate-x-1/2 text-[11px] tabular-nums text-amber-dim" style={{ left: `${(100 * twoLineX(scale, v.timeMs)) / width}%` }}>
              {fmtInt(v.day, lang)}
            </span>
          ))}
      </div>
    </div>
  )
}
