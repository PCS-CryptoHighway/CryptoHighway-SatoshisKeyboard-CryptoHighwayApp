// W-6 vitrin (not shipped: outside src/, served by the dev server only). Each section is labelled:
//   SERVER · REAL BOOKS  the real RoundView (what Liquidity draws for a waiting round) with the preview the SERVER'S OWN
//                        `likiditeOnizlemesi` built from the vector's raw Binance depth-100 bodies (2026-10-01, onizleme.json,
//                        onizleme-uret.mts) in the pilot's shuffled order; guesses are the page's own clicks (▲▼ / tap),
//                        LOCK opens when three are set. A browser without a session cannot ask /onizleme, so the data is fed.
//   iOS FIXTURE          iOS sk_p07_tanima_fikstur.json (Server S-P07 shape): one pair without a book → OFFLINE + reason;
//                        the counter (lock tap + KILIT_SN) and the after-lock READING THE BOOK with the server's guesses.
//   HEAD                 the real Liquidity view: PLAY ROUND (no round) · VOID line + NEXT ROUND.
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../src/i18n'
import { parseCampaign, type LessonDetail } from '../../../src/api/train'
import { readPreview } from '../../../src/api/train/likidite'
import type { Player } from '../../../src/store/sunucu/train'
import { Liquidity, RoundView } from '../../../src/screens/train/patterns/Liquidity'
import { readVisible, setupOf, waitReason } from '../../../src/screens/train/patterns/liquidity/sunum'
import REAL from './onizleme.json'
import IOS from './ios-fikstur.json'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const constants = Object.fromEntries(Object.entries(REAL.constants as Record<string, { deger: number | string; kaynakIzi: string }>).map(([k, v]) => [k, { value: v.deger, trace: v.kaynakIzi }])) as LessonDetail['constants']
const lesson: LessonDetail = { id: 'P07', title: 'P07', promise: '', pattern: 'likidite', kind: 'ALGI', path: null, length: null, traces: [], playerState: 'devam', condition: null, howItWorks: [], constants, resultSentences: {} }
const k = setupOf(constants)!
const real = REAL.snapshots[0]!
const realPreview = readPreview(real.preview)!
const ladder = String(constants.MERDIVEN?.value).split(',').map(Number)
const realVisible = readVisible({ asama: 'tahmin', sira: real.order, merdiven: ladder })!
const iosPreview = readPreview(IOS.onizleme)!
const iosGuess = readVisible(IOS.tahmin)!
const iosFill = readVisible(IOS.dolum)!
const player: Player = { lesson: undefined, campaign: null, failure: null, lockedCondition: null, refusal: null, busy: false, start: async () => {}, openRound: async () => 'account', decide: async () => 'account', refresh: async () => false }
const camp = (turlar: unknown[]) => parseCampaign({ id: 'vitrin', dersId: 'P07', durum: 'ACIK', baslangicP1x: 1_000_000, bakiyeP1x: 1_000_000, hedefTur: null, bitenTur: 0, acildi: new Date().toISOString(), turlar, karne: null, araKarne: null, siradakiTur: null })!
const voidRound = { id: 'v', sira: 1, kalip: 'likidite', durum: 'VOID', sembol: 'BTCUSDT', aralik: '1m', karar: {}, sonuc: null, netP1x: null, ucretP1x: 0, olusturuldu: new Date().toISOString(), kapandi: null, dolumlar: [], gorunurDurum: null }
const label = (s: string) => <p className="text-[10px] tracking-[0.15em] text-amber-dim">{s}</p>

function Interactive() {
  const [guesses, setGuesses] = useState<Record<string, number>>({})
  const withBook = new Set(realPreview.pariteler.filter((p) => p.defter != null).map((p) => p.sembol))
  const wait = waitReason(realVisible.sira, guesses, withBook, realVisible.merdiven)
  return <RoundView k={k} g={realVisible} preview={realPreview} guesses={guesses} pickOn onPick={(s, b) => setGuesses((g) => ({ ...g, [s]: b }))} failure={null} lockShown lockOn={wait == null} busy={false} onLock={() => {}} targetMs={null} />
}

function Counting() {
  // The counter re-armed every 4 s so a frame at any moment shows it counting (lock tap + KILIT_SN).
  const [at, setAt] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setAt(Date.now()), 4000)
    return () => clearInterval(id)
  }, [])
  return <RoundView k={k} g={iosGuess} preview={iosPreview} guesses={{ QUICKUSDT: 0.5, BTCUSDT: 0.001, ATOMUSDT: 0.05 }} pickOn={false} onPick={() => {}} failure={null} lockShown={false} lockOn={false} busy onLock={() => {}} targetMs={at + k.lockSec * 1000} />
}

function Vitrin() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 p-4 text-fg">
      <section className="flex flex-col gap-2" data-section="real">
        {label(`SERVER · REAL BOOKS · Binance ${real.fetched} · Server ${REAL.source.server} likiditeOnizlemesi`)}
        <Interactive />
      </section>
      <section className="flex flex-col gap-2" data-section="offline">
        {label('iOS FIXTURE · sk_p07_tanima_fikstur.json · one pair without a book')}
        <RoundView k={k} g={iosGuess} preview={iosPreview} guesses={{ BTCUSDT: 0.001, ATOMUSDT: 0.05 }} pickOn onPick={() => {}} failure={null} lockShown lockOn={false} busy={false} onLock={() => {}} targetMs={null} />
      </section>
      <section className="flex flex-col gap-2" data-section="counter">
        {label('iOS FIXTURE · the lock request running: counter to the tap + KILIT_SN')}
        <Counting />
      </section>
      <section className="flex flex-col gap-2" data-section="reading">
        {label('iOS FIXTURE · after the lock: the server guesses, the fill moment passed')}
        <RoundView k={k} g={iosFill} preview={null} guesses={iosFill.tahminler ?? {}} pickOn={false} onPick={() => {}} failure={null} lockShown={false} lockOn={false} busy={false} onLock={() => {}} targetMs={iosFill.dolumEnErkenMs} />
      </section>
      <section className="flex flex-col gap-2" data-section="head">
        {label('HEAD · the real Liquidity view: no round · a VOID round')}
        <Liquidity lesson={lesson} campaign={camp([])} player={player} />
        <Liquidity lesson={lesson} campaign={camp([voidRound])} player={player} />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
