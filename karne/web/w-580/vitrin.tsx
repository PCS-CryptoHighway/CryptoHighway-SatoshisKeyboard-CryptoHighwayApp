// Blok 580 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   LIVE     the real P05 view (through the tp-sl-tur kip selector): this browser has no session, so no campaign is read and
//            the server's meters are absent → the honest OFFLINE waiting state
//   FIXTURE  P05's pieces from fikstur.json (written from Server cf94ee4a + iOS f6cc6510 by git show; September 2026 prices)
//   REPLAY   the vector round's replay, its candles read LIVE from the local API (`/market/klines`, 29 Sep 2026)
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { parseCampaign, type LessonDetail, type Round } from '../../../src/api/train'
import { readVisible } from '../../../src/api/train/tp-sl-tur'
import type { TpSlGorunurDurum } from '../../../src/api/train-sozlesme'
import type { Player } from '../../../src/store/sunucu/train'
import { Card } from '../../../src/screens/train/parts'
import { TpSlTur } from '../../../src/screens/train/patterns/tp-sl-tur'
import { FlagWindow, meterRows } from '../../../src/screens/train/patterns/tp-sl-tur/P05'
import { MoveTrail, P05BadgeView, P05LockedKey, P05Meters, P05Replay, P05Scorecard, liveTrail, meters } from '../../../src/screens/train/patterns/tp-sl-tur/P05Parts'
import { OpenRound } from '../../../src/screens/train/patterns/tp-sl-tur/shared'
import F from './fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(F.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P05', title: 'P05', promise: '', pattern: 'tp-sl-tur', kind: 'KARAR', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: {} }
const sefer = (extra: Record<string, unknown>, turlar: unknown[] = []) => parseCampaign({ id: 'vitrin', dersId: 'P05', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: null, bitenTur: 0, turlar, karne: null, araKarne: null, siradakiTur: new Date(Date.now() + 9 * 60_000).toISOString(), ...extra })!
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }
const syms = String(F.constants.SYMS.deger).split(',')
const R = F.record as Record<string, number | string>
const num = (k: string) => R[k] as number
const cent = (d: number) => Math.round(d * 100)
const iz = { originT: num('originT'), origin: num('origin'), flagT: num('flagT'), flagP: num('flagP'), decT: null, decP: null, enIyiP: num('peak') }
const base = { ders: 'P05', sembol: 'BTCUSDT', yon: 'SHORT', atr: num('atr'), iv: null, ucretOrani: null, kapatIstegiMs: null, olay: null, plan: null }
const flagG = readVisible({
  ...base, faz: 'isaret', giris: null, girisMs: null, tp: null, sl: null, bitisMs: null, pencereBitisMs: Date.now() + 11 * 60_000, baslangic: num('sl'), iz,
  canli: { fiyat: num('decP'), zamanMs: num('decT'), acik: null, simdiGirersen: { delayS: num('delayS'), delayC: num('delayC'), pastATR: num('pastATR'), stopATR: num('stopATR'), chase: false, pct: num('pct'), stopIsaretteAtr: num('th'), riskP1x: cent(num('risk')), ucretP1x: cent(num('fee')) }, birakSonrasiAtr: null },
}) as TpSlGorunurDurum
const flagRound: Round = { id: 'f', seq: 1, pattern: 'tp-sl-tur', state: 'BEKLIYOR', symbol: 'BTCUSDT', interval: '15m', decision: { ders: 'P05', isaret: F.flag }, result: null, netP1x: null, feeP1x: 0, createdAt: '', closedAt: null, fills: [], visible: flagG }
const posG = readVisible({
  ...base, faz: 'pozisyon', giris: num('decP'), girisMs: num('decT'), tp: num('tp'), sl: num('sl'), bitisMs: Date.now() + 97 * 60_000, pencereBitisMs: null, baslangic: null, iz: { ...iz, decT: num('decT'), decP: num('decP') },
  canli: { fiyat: num('exitP'), zamanMs: num('exitT'), acik: { brutP1x: cent(num('gross')), ucretP1x: cent(num('fee')), netP1x: cent(num('pnl')), R: num('R') }, simdiGirersen: null, birakSonrasiAtr: null },
}) as TpSlGorunurDurum
const posRound: Round = { ...flagRound, id: 'p', state: 'ACIK', visible: posG, fills: [{ at: '', price: String(num('decP')), amount: num('qty').toFixed(8), side: 'SELL', feeP1x: cent(num('fee') / 2), source: 'vitrin' }] }
const closed: Round = { id: 'c', seq: 1, pattern: 'tp-sl-tur', state: 'KAPANDI', symbol: 'BTCUSDT', interval: '15m', decision: { ders: 'P05' }, result: { ...R, ders: 'P05' }, netP1x: cent(num('pnl')), feeP1x: cent(num('fee')), createdAt: '', closedAt: '', fills: [], visible: null }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Vitrin() {
  const waiting = sefer({ p05Olcer: F.meters })
  const trailFlag = liveTrail({ long: false, origin: iz.origin, flagP: iz.flagP, now: num('decP'), decP: null, bestP: iz.enIyiP, flagAtr: num('th'), nowAtr: num('stopATR') })
  const trailPos = liveTrail({ long: false, origin: iz.origin, flagP: iz.flagP, now: num('exitP'), decP: num('decP'), bestP: iz.enIyiP, flagAtr: null, nowAtr: null })
  return (
    <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4" data-vitrin>
      {label(`580 · LIVE · signed out: no campaign read, meters absent (${lang})`)}
      <div data-section="live">
        <TpSlTur lesson={lesson} campaign={sefer({})} player={player} />
      </div>
      {label('580 · FIXTURE · waiting · meters = iOS 546 guard case 1 in the Server row shape')}
      <Card label={<span aria-hidden />} badge={<P05BadgeView badge={{ kind: 'sakin' }} />}>
        <div className="flex flex-col gap-3" data-section="waiting">
          <P05Meters meters={meters(syms, meterRows(waiting))} interval="15m" />
          <P05LockedKey state={{ kind: 'hareketBekleniyor' }} />
        </div>
      </Card>
      {label('580 · FIXTURE · the flag window · Server p05.json vector «p05-time»')}
      <Card label={<span aria-hidden />} badge={<P05BadgeView badge={{ kind: 'hareket', long: false, symbol: 'BTCUSDT' }} />}>
        <div className="flex flex-col gap-3" data-section="flag">
          <FlagWindow round={flagRound} flag={F.flag as Record<string, unknown>} visible={flagG} atrN={14} locked={false} busy={false} long={false} onDecide={() => {}} />
          {trailFlag && <MoveTrail trail={trailFlag} />}
        </div>
      </Card>
      {label('580 · FIXTURE · in the trade · live price = the vector exit')}
      <Card label={<span aria-hidden />} badge={<P05BadgeView badge={{ kind: 'islemde' }} />}>
        <div className="flex flex-col gap-3" data-section="position">
          <OpenRound round={posRound} visible={posG} atrN={14} />
          {trailPos && <MoveTrail trail={trailPos} />}
          <P05LockedKey state={{ kind: 'bitis', ms: posG.bitisMs }} />
        </div>
      </Card>
      {label('580 · REPLAY · the vector round, candles read live from the local API')}
      <div data-section="replay">
        <P05Replay round={closed} interval="15m" />
      </div>
      {label('580 · FIXTURE · scorecard · the vector campaign (pilot stats in P1X)')}
      <Card label={<span aria-hidden />}>
        <P05Scorecard lesson={lesson} campaign={waiting} scorecard={F.karne as Record<string, unknown>} />
      </Card>
      {label('580 · FIXTURE · the locked key states')}
      <div className="flex flex-col gap-2" data-section="keys">
        <P05LockedKey state={{ kind: 'cevrimdisi' }} />
        <P05LockedKey state={{ kind: 'geriGosterim', ms: Date.now() + 42 * 60_000 }} />
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
