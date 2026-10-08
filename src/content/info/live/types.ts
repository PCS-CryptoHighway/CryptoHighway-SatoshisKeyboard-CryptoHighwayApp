import type { InfoId } from '..'
import type { Quote } from '../../../store/prices'
import type { useGame } from '../../../store/store'
import type { ServerProgress } from '../../../store/sunucu/ilerleme'

// A sheet's live values: short label and value pairs, read from the game state every 250 ms while the sheet is open.
// `server`: the game server's answers (streak, guide and its trial keyboards, quests, cutoff records, open positions,
// the forge shelf's keyboards) exactly as the screens hold them; the rows for those read only this (one counter,
// DERSLER Kural 3).
export type LiveCtx = { game: ReturnType<typeof useGame.getState>; now: number; quote: (symbol: string) => Quote | undefined; server: ServerProgress }
export type LiveRows = Array<[string, string]>
export type LiveFn = (ctx: LiveCtx) => LiveRows
export type LiveMap = Partial<Record<InfoId, LiveFn>>
