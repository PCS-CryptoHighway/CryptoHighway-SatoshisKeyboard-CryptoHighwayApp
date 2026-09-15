import type { InfoId } from '..'
import type { Quote } from '../../../store/prices'
import type { useGame } from '../../../store/store'

// A sheet's live values: short label and value pairs, read from the game state every 250 ms while the sheet is open.
export type LiveCtx = { game: ReturnType<typeof useGame.getState>; now: number; quote: (symbol: string) => Quote | undefined }
export type LiveRows = Array<[string, string]>
export type LiveFn = (ctx: LiveCtx) => LiveRows
export type LiveMap = Partial<Record<InfoId, LiveFn>>
