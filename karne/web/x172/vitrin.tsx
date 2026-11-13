// X172 vitrin (not shipped): the real P08 box (W-7 data: the Server's own `tasfiyeOnizlemesi`, karne/web/w-7/fikstur.json)
// and the real position row, with the app's InfoSheetHost mounted. The frame script taps each i: the box's sheet titles its
// live section «IF YOU OPEN NOW» (iOS canliBasligi), the position's keeps «Live values».
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import type { LessonDetail, Round } from '../../../src/api/train'
import { InfoSheetHost } from '../../../src/components/info/InfoSheetHost'
import { LiquidationView } from '../../../src/screens/train/patterns/Liquidation'
import { openWait, readPreview, readVisible, setupOf, type OpenPreview, type Side } from '../../../src/screens/train/patterns/liquidation/sunum'
import REAL from '../w-7/fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang
const constants = Object.fromEntries(Object.entries(REAL.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const k = setupOf(constants)!
const preview = readPreview(REAL.kutu) as OpenPreview
const position = readVisible(REAL.gorunur)!
const noop = () => {}
const row = { draft: null, note: null, previewLine: null, onDrag: noop, onRelease: noop, onClose: noop }
const box = { side: 'long' as Side, lev: 25, margin: 100, preview, wait: openWait(preview, false), previewFailure: null, onSide: noop, onMargin: noop, onLev: noop, onOpen: noop }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section data-section="box">
        <LiquidationView k={k} round={null} g={null} campaignOpen box={box} row={row} busy={false} failure={null} reason={null} readFailed={false} />
      </section>
      <section data-section="position">
        <LiquidationView k={k} round={{ id: 'v' } as Round} g={position} campaignOpen box={box} row={row} busy={false} failure={null} reason={null} readFailed={false} nowMs={REAL.kaynak.sonraMs + 1_000} />
      </section>
    </div>
    <InfoSheetHost />
  </StrictMode>,
)
