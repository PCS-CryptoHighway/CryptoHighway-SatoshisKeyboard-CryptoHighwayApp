// The Train chart's history: `GET /market/klines` (spot) or `/market/mark-klines` (P08 perp mark), the lesson's interval,
// 39 closed candles + the forming one. One loader per chart; it re-asks when the forming candle closes (the closed candle
// settles on the server's exact values, volume included) and retries on its own schedule only while the chart is on
// screen and the tab in front (iOS SKTrainGrafigi.yukle + IstekGeriCekilme). Nothing is invented when the server is silent.
import type { ApiResult } from '../../../api/client'
import { fetchKlines, fetchMarkKlines, type Klines } from '../../../api/sk'
import { candleOf, retryAfterMs, type Candle, type LoadOutcome } from './sunum'

export type Source = { kind: 'spot' } | { kind: 'perpMark' }

// Why the chart has no candles, in the terminal's own words (iOS SKTerminalHatasi): the component maps these to catalog keys.
export type LoadNote = 'signed-out' | 'unreachable' | 'refused' | 'no-source' | null

export type LoadResult = { candles: Candle[]; outcome: LoadOutcome; note: LoadNote }

export async function loadCandles(symbol: string, interval: string, limit: number, startMs: number | null, source: Source, signal?: AbortSignal): Promise<LoadResult> {
  const r: ApiResult<Klines> = source.kind === 'perpMark' ? await fetchMarkKlines(symbol, interval, limit, signal) : await fetchKlines(symbol, interval, limit, signal, startMs ?? undefined)
  if (!r.ok) {
    if (r.reason === 'signed-out') return { candles: [], outcome: 'permanent', note: 'signed-out' }
    if (r.status === 429) return { candles: [], outcome: 'limited', note: 'unreachable' }
    // 4xx is permanent: the server refused the request; asking again only grows the flood (P09 window, 75 × 400).
    if (r.reason === 'refused' || r.reason === 'closed') return { candles: [], outcome: 'permanent', note: 'refused' }
    return { candles: [], outcome: 'error', note: 'unreachable' }
  }
  const candles = r.data.candles.map(candleOf).filter((c): c is Candle => c != null)
  return { candles, outcome: candles.length ? 'full' : 'empty', note: candles.length ? null : 'no-source' }
}

export { retryAfterMs }
