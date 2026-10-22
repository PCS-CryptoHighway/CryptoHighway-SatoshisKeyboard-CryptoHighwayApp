import type { ApiFailure, ApiResult } from '../api/client'
import type { ServerBookLevel, ServerManipBook, ServerManipInstrument } from '../api/manip'

// What the Manipulation screen draws from the game server (Blok 220, iOS SKManipulationEkrani + SKManipDefterKarti).
// undefined = still asking. A failure is drawn by ServerLine (OFFLINE, the closed sentence, …); never a stand-in body.

export type Failure = { reason: ApiFailure; status?: number; code?: string }

export type MarketView =
  | { state: 'asking' }
  | { state: ApiFailure; failure: Failure }
  | { state: 'empty' }
  | { state: 'market'; instruments: ServerManipInstrument[] }

export type BookView =
  | { state: 'asking' }
  | { state: ApiFailure; failure: Failure }
  | { state: 'empty'; book: ServerManipBook }
  | { state: 'levels'; book: ServerManipBook; asks: ServerBookLevel[]; bids: ServerBookLevel[] }

// iOS shows eight levels a side, best price next to the curve row.
export const BOOK_LEVELS = 8

const failureOf = (r: Extract<ApiResult<unknown>, { ok: false }>): Failure => ({ reason: r.reason, ...(r.status != null ? { status: r.status } : {}), ...(r.code ? { code: r.code } : {}) })

export function marketView(r: ApiResult<ServerManipInstrument[]> | undefined): MarketView {
  if (r === undefined) return { state: 'asking' }
  if (!r.ok) return { state: r.reason, failure: failureOf(r) }
  return r.data.length === 0 ? { state: 'empty' } : { state: 'market', instruments: r.data }
}

export function bookView(r: ApiResult<ServerManipBook> | undefined): BookView {
  if (r === undefined) return { state: 'asking' }
  if (!r.ok) return { state: r.reason, failure: failureOf(r) }
  const book = r.data
  if (book.empty || (book.asks.length === 0 && book.bids.length === 0)) return { state: 'empty', book }
  return { state: 'levels', book, asks: book.asks.slice(0, BOOK_LEVELS), bids: book.bids.slice(0, BOOK_LEVELS) }
}
