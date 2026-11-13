// W-10 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · READY      the real BinaryView with the preview the SERVER'S OWN `ikiliOnizlemesi` built from today's real
//                       daily closes (fikstur.json, fikstur.ts): BTC/PAXG, the two lines, the window, the gate open; the
//                       slider untouched («—», the hint line). The slider is the page's own (the kare script drags it).
//   SERVER · MEASURED   two guesses the Server measured at the lock (`seridenOlc` + `yeniTahmin`): frame 3 · a HIT and a
//                       MISS in the book.
//   SERVER · WAITING    a measured guess + a guess whose second series has not come (`denemeUygula` 2 tries): the
//                       preview's BEKLEYEN_VAR gate · «try 3 of 10».
//   SERVER · VOID       a guess retried to the cap (VOID · NO DATA) next to two measured ones.
//   SERVER · OFFLINE    the measured guesses, the preview unreachable (the client's state: OFFLINE, no chart, no lock).
//   iOS FIXTURE         sk_p10_t9_fikstur.json `karisik` + the `tam` preview · a 400 AYNI_COIN answer above the key.
// P10 is `denetimli` on the Server (not in GET /dersler): no live campaign can be opened, so the Server-built data is fed;
// the «today?» clock of the lock moments reads the fetch moment.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { BinaryView, lessonSetup, type BinaryViewProps } from '../../../src/screens/train/patterns/Binary'
import { readPreview, readVisible } from '../../../src/screens/train/patterns/BinaryParts'
import REAL from './fikstur.json'
import IOS from './ios-fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const setup = lessonSetup(Object.fromEntries(Object.entries(REAL.constants).map(([k, v]) => [k, { value: v.deger as number | string | boolean, trace: '' }])))!
const scene = (ad: string): Partial<BinaryViewProps> => {
  const s = REAL.scenes.find((x) => x.ad === ad)!
  const o = readPreview(s.onizleme)!
  return {
    a: o.a, b: o.b, preview: o, g: s.gorunur ? readVisible(s.gorunur) : null, hasRound: s.gorunur != null,
    prices: { ...(o.canli.a ? { [o.a]: o.canli.a.fiyat } : {}), ...(o.canli.b ? { [o.b]: o.canli.b.fiyat } : {}) },
  }
}
const noop = () => {}
const base: BinaryViewProps = {
  setup, campaignOpen: true, hasRound: false, g: null, a: null, b: null, onPair: noop, stepValue: null, onStep: noop, prices: {}, preview: null,
  unreadable: false, serverFail: null, busy: false, onLock: noop, failure: null, refusal: null, toast: null, onToastDone: noop, nowMs: REAL.kaynak.cekildiMs,
}
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

// The slider and the pair are the page's own state (the preview stays the scene's: another pair reads «loading»).
function Live(p: Partial<BinaryViewProps> & { step0?: number | null }) {
  const [step, setStep] = useState<number | null>(p.step0 ?? null)
  const [pair, setPair] = useState<[string | null, string | null]>([p.a ?? null, p.b ?? null])
  return <BinaryView {...base} {...p} a={pair[0]} b={pair[1]} onPair={(a, b) => setPair([a, b])} stepValue={step} onStep={setStep} />
}

function Vitrin() {
  const at = `Binance 1d ${REAL.kaynak.cekildi} · Server ${REAL.kaynak.server}`
  const measured = scene('olculdu')
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="ready">
        {label(`SERVER · READY · ikiliOnizlemesi · ${at}`)}
        <Live {...scene('hazir')} />
      </section>
      <section className="flex flex-col gap-2" data-section="measured">
        {label('SERVER · MEASURED · seridenOlc + yeniTahmin · ikiliGorunurDurum')}
        <Live {...measured} step0={4} />
      </section>
      <section className="flex flex-col gap-2" data-section="waiting">
        {label('SERVER · WAITING · a missing series, denemeUygula x2 · BEKLEYEN_VAR')}
        <Live {...scene('bekliyor')} step0={4} />
      </section>
      <section className="flex flex-col gap-2" data-section="void">
        {label('SERVER · VOID · a series retried to the cap')}
        <Live {...scene('void')} step0={-6} />
      </section>
      <section className="flex flex-col gap-2" data-section="offline">
        {label('SERVER · the measured guesses, preview unreachable (OFFLINE)')}
        <Live {...measured} preview={null} unreadable step0={4} />
      </section>
      <section className="flex flex-col gap-2" data-section="ios">
        {label('iOS FIXTURE · karisik + tam · 400 AYNI_COIN answer')}
        <Live
          {...(() => {
            const o = readPreview(IOS.onizleme.find((x) => x.ad === 'tam')!.yanit)!
            return { a: o.a, b: o.b, preview: o, g: readVisible(IOS.gorunurDurum.find((x) => x.ad === 'karisik')!.yanit), hasRound: true }
          })()}
          failure="INVALID_DECISION"
          refusal="AYNI_COIN"
          step0={10}
          nowMs={1793883720000}
        />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
