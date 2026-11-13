// W-7 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · FRAME 1   the real LiquidationView box with the previews the SERVER'S OWN `tasfiyeOnizlemesi` built from the
//                      vector's real perp trade + mark (fikstur.json, fikstur.ts): the defaults LONG 25x $100, and SHORT 50x
//                      $250. The pick is the page's own clicks; a pick without its preview → «—» and OPEN waits (no stale line).
//   SERVER · FRAME 2   the position the Server's `p08TurAc` opened (LONG 50x $100), `tasfiyeGorunurDurum` 74 min later at
//                      that minute's real trade + mark; the slider draft 10x with the Server's leverage preview (`kaldirac`).
//   SERVER · OFFLINE   the same position, no live price (`tasfiyeGorunurDurum(…, null)`).
//   iOS FIXTURE        sk_p08_pozisyon_fikstur.json: liquidating (SHORT) · funding rows + cut ATR.
// The chart is the real TrainChart on the perp mark source (local API `/market/mark-klines`): today's mark candles, so the
// October position's lines may sit off its axis. A browser without a session cannot ask /onizleme, so the data is fed.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import type { LessonDetail, Round } from '../../../src/api/train'
import { LiquidationView } from '../../../src/screens/train/patterns/Liquidation'
import { leverageNote, matches, openWait, readPreview, readVisible, setupOf, type LeveragePreview, type OpenPreview, type Side } from '../../../src/screens/train/patterns/liquidation/sunum'
import REAL from './fikstur.json'
import IOS from './ios-fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(REAL.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const k = setupOf(constants)!
const previews = [readPreview(REAL.kutu), readPreview(REAL.kutuKisa)].filter((p): p is OpenPreview => p?.dal === 'acilis')
const position = readVisible(REAL.gorunur)!
const positionOff = readVisible(REAL.gorunurCanliYok)!
const lev = readPreview(REAL.kaldirac) as LeveragePreview
const liquidating = readVisible(IOS.gorunur.tasfiye)!
const funding = readVisible(IOS.gorunur.funding)!
const round = { id: 'vitrin' } as Round
const noop = () => {}
const row = { draft: null, note: null, previewLine: null, onDrag: noop, onRelease: noop, onClose: noop }
const box = { side: 'long' as Side, lev: k.levDefault, margin: k.marginDefault, preview: null, wait: null, previewFailure: null, onSide: noop, onMargin: noop, onLev: noop, onOpen: noop }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
const atMs = REAL.kaynak.sonraMs + 1_000

function Box() {
  const [side, setSide] = useState<Side>('long')
  const [l, setL] = useState(k.levDefault)
  const [m, setM] = useState(k.marginDefault)
  const p = previews.find((o) => matches(o, side, l, m)) ?? null
  return <LiquidationView k={k} round={null} g={null} campaignOpen box={{ side, lev: l, margin: m, preview: p, wait: openWait(p, false), previewFailure: null, onSide: setSide, onMargin: setM, onLev: setL, onOpen: noop }} row={row} busy={false} failure={null} reason={null} readFailed={false} />
}

function Vitrin() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="box">
        {label(`SERVER · FRAME 1 · Binance perp ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server} tasfiyeOnizlemesi`)}
        <Box />
      </section>
      <section className="flex flex-col gap-2" data-section="position">
        {label('SERVER · FRAME 2 · p08TurAc LONG 50x $100 · tasfiyeGorunurDurum · slider draft 10x (Server leverage preview)')}
        <LiquidationView k={k} round={round} g={position} campaignOpen box={box} row={{ ...row, draft: 10, note: leverageNote(lev, 10), previewLine: lev.tasfiyeFiyati }} busy={false} failure={null} reason={null} readFailed={false} nowMs={atMs} />
      </section>
      <section className="flex flex-col gap-2" data-section="offline">
        {label('SERVER · the same position, no live price')}
        <LiquidationView k={k} round={round} g={positionOff} campaignOpen box={box} row={row} busy={false} failure={null} reason={null} readFailed={false} nowMs={atMs} />
      </section>
      <section className="flex flex-col gap-2" data-section="liquidating">
        {label('iOS FIXTURE · SHORT, mark crossed the line: LIQUIDATING…')}
        <LiquidationView k={k} round={round} g={liquidating} campaignOpen box={box} row={row} busy={false} failure={null} reason={null} readFailed={false} nowMs={1_762_070_000_000} />
      </section>
      <section className="flex flex-col gap-2" data-section="funding">
        {label('iOS FIXTURE · funding rows, an hourly candle missing (ATR cut)')}
        <LiquidationView k={k} round={round} g={funding} campaignOpen box={box} row={row} busy={false} failure={null} reason={null} readFailed={false} nowMs={1_762_070_000_000} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
