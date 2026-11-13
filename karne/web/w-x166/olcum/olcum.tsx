// X166 measurement page (not shipped: outside src/, served by the dev server only). The REAL TrainChart (spot, BTCUSDT,
// the lesson interval 1m) against the local game server through the dev proxy, signed out (ticks come from the real
// priceFeed poll of /market/prices). Two probes, no product code touched:
//   · every GET /market/klines the page sends is logged (start time + the answer's last openTime) by wrapping fetch;
//   · every 250 ms the chart's own `x(open)` (lightweight-charts timeToCoordinate, null when the series has no bar at that
//     time) tells whether the CURRENT minute's candle is on the chart → a dropped forming candle shows as `false`;
//   · every live tick the feed hands the page (the same subscribePrice the chart listens to) is logged with its time.
// The runner (cdp.mjs) reads window.__olcum.
import '../../../../src/styles/app.css'
import { createRoot } from 'react-dom/client'
import { setLang } from '../../../../src/i18n'
import { TrainChart, type TrainChartApi } from '../../../../src/screens/train/chart/TrainChart'
import { subscribePrice } from '../../../../src/sim/prices'

setLang('en')
type Req = { t: number; lastOpen: number | null }
type Sample = { t: number; shown: boolean }
const olcum: { requests: Req[]; samples: Sample[]; ticks: number[] } = { requests: [], samples: [], ticks: [] }
;(window as unknown as { __olcum: typeof olcum }).__olcum = olcum

const realFetch = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (!url.includes('/market/klines')) return realFetch(input, init)
  const row: Req = { t: Date.now(), lastOpen: null }
  olcum.requests.push(row)
  const res = await realFetch(input, init)
  res
    .clone()
    .json()
    .then((j: { data?: { candles?: { openTime: number }[] } }) => void (row.lastOpen = j.data?.candles?.at(-1)?.openTime ?? null))
    .catch(() => {})
  return res
}

subscribePrice('BTCUSDT', (q) => void (q.status === 'live' && q.price > 0 && olcum.ticks.push(Date.now())))

let api: TrainChartApi | null = null
setInterval(() => {
  if (!api) return
  const minute = Math.floor(Date.now() / 60_000) * 60
  olcum.samples.push({ t: Date.now(), shown: api.x(minute) != null })
}, 250)

createRoot(document.getElementById('root')!).render(
  <div style={{ width: 600, padding: 16 }}>
    <TrainChart symbol="BTCUSDT" interval="1m" onApi={(a) => void (api = a)} />
  </div>,
)
