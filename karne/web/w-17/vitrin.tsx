// W-17 vitrin (not shipped: outside src/, served by the dev server only). Every section is one of iOS's OWN vitrin states
// (ios-vitrin.json = iOS tools/numbers/sk_p17_vitrin_fikstur.json @ c8a314fe, the device frame's fixture; its karne-* scorecards
// are the Server's own functions, sk_p17_vitrin_karne_uret.ts). P17 is `denetimli` on the Server (not in the lesson list, K3):
// no live campaign can be opened, so the live chart is today's real BTC 1h from the local API with NO zone band — the fixture's
// zones sit at $97k, outside today's axis (written in the report as not measured).
// The app's own components draw every section; nothing here computes a number.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang, useTranslation } from '../../../src/i18n'
import { parseCampaign, parseLessonDetail, type Campaign, type LessonDetail } from '../../../src/api/train'
import { TrainChart } from '../../../src/screens/train/chart/TrainChart'
import { Card } from '../../../src/screens/train/parts'
import { DraftCard, FocusCard, PanelBody, ZoneRows, allRawZones, allZones } from '../../../src/screens/train/patterns/AcceptReject'
import { Segments } from '../../../src/screens/train/widgets/Segments'
import { focus, list, type Panel, type Preview } from '../../../src/screens/train/patterns/accept-reject/sunum'
import { Scorecard } from '../../../src/screens/train/scorecard/Scorecard'
import V from './ios-vitrin.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

type Hal = { sefer: unknown; onizleme: Preview | null }
const H = V.haller as unknown as Record<string, Hal>
const lesson = parseLessonDetail(lang === 'tr' ? V.dersTr : V.ders) as LessonDetail
const campaign = (h: string) => parseCampaign(H[h]!.sefer) as Campaign
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>
const noop = () => undefined
const panel = (h: string, mode: Panel) => <PanelBody mode={mode} preview={H[h]!.onizleme} busy={false} offline={mode.kind === 'offline'} maxz={3} minGap={0.25} onRead={noop} onRedraw={noop} />

function Zones({ h }: { h: string }) {
  const c = campaign(h)
  const zs = allZones(c)
  const raw = allRawZones(c)
  return (
    <>
      <Card label={<span aria-hidden />}>
        <div className="flex flex-col gap-3">
          {list(zs).map((z) => (
            <div key={z.id} className="relative rounded-lg border border-line px-2.5 py-1.5" data-p17-zone>
              <ZoneRows zone={z} raw={raw.find((x) => x.id === z.id) ?? null} far={4} away={1} sentences={lesson.resultSentences} />
            </div>
          ))}
        </div>
      </Card>
      <FocusCard zone={focus(zs)} far={4} away={1} k={6} />
    </>
  )
}

function Vitrin() {
  const { t } = useTranslation('train')
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="chart">
        {label('LIVE · BTCUSDT 1h (local API) · 1H / 4H picker · no band: the fixture zones are at $97k, off today\'s axis')}
        <Segments items={[{ value: '1h', label: t('p09.segment.1h') }, { value: '4h', label: t('p17.segment.4h') }]} selected="1h" onSelect={noop} />
        <TrainChart symbol="BTCUSDT" interval="1h" />
      </section>
      <section className="flex flex-col gap-2" data-section="taslak">
        {label('iOS VITRIN · taslak · the draft card (the server preview: range · side · height)')}
        <Card label={<span aria-hidden />}>
          <DraftCard preview={H.taslak!.onizleme} busy={false} offline={false} minGap={0.25} onRead={noop} onRedraw={noop} />
        </Card>
      </section>
      <section className="flex flex-col gap-2" data-section="ret">
        {label('iOS VITRIN · ret · the draft refused by the server (buttons off, REDRAW on)')}
        <Card label={<span aria-hidden />}>
          <DraftCard preview={H.ret!.onizleme} busy={false} offline={false} minGap={0.25} onRead={noop} onRedraw={noop} />
        </Card>
      </section>
      <section className="flex flex-col gap-2" data-section="paneller">
        {label('iOS VITRIN · bos · hazir-degil · cevrimdisi · kayit · yukleniyor — the panel modes')}
        <Card label={<span aria-hidden />}>
          <div className="flex flex-col gap-3">
            {panel('bos', { kind: 'empty', free: H.bos!.onizleme!.serbest })}
            {panel('hazir-degil', { kind: 'lock', reason: 'HAZIR_DEGIL' })}
            {panel('cevrimdisi', { kind: 'offline' })}
            {panel('kayit', { kind: 'record' })}
            {panel('yukleniyor', { kind: 'loading' })}
          </div>
        </Card>
      </section>
      <section className="flex flex-col gap-2" data-section="bekliyor">
        {label('iOS VITRIN · bekliyor · the zone list + «Your read» (waiting)')}
        <Zones h="bekliyor" />
      </section>
      <section className="flex flex-col gap-2" data-section="puanlaniyor">
        {label('iOS VITRIN · puanlaniyor · scoring')}
        <Zones h="puanlaniyor" />
      </section>
      <section className="flex flex-col gap-2" data-section="void">
        {label('iOS VITRIN · void')}
        <Zones h="void" />
      </section>
      {(['karne-ara', 'karne-bitti', 'karne-az', 'karne-sure', 'karne-void'] as const).map((h) => (
        <section key={h} className="flex flex-col gap-2" data-section={h}>
          {label(`iOS VITRIN · ${h} · the scorecard (Server functions)`)}
          <Scorecard lesson={lesson} campaign={campaign(h)} round={null} />
        </section>
      ))}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
