import { useEffect, useState } from 'react'
import type { ApiResult } from '../../api/client'
import { useSession } from '../../api/session'
import { fetchTrades, isUnreadable, type PositionMode, type ServerTrade, type SigningKey, type TradePage } from '../../api/terminal'
import type { Mode } from '@ch/sk-core/rules/keyboard'
import type { SignedTrade } from '@ch/sk-core/rules/trade-log'
import { verifyServerTrade, type Verdict } from '../../core/imza'
import { TERMINAL_SOURCE, type Said, type TerminalSource } from './terminal'

// The Profile screen's record (Blok 457, K4-23). When the terminal runs on the game server the PnL card is the
// server's record, every page of GET /sk/terminal/trades, and each signature is the server's Ed25519 checked here
// (core/imza.ts). The browser engine's own records ('local') are shown as this browser's and are never called
// signed: their HMAC is made with a secret the browser derives itself and proves nothing to anyone.

// One closed trade as the Profile draws it: the numbers the stats and the curve read, and the server's card if any.
export type ProfileTrade = {
  id: string
  marketId: string
  side: 'long' | 'short'
  leverage: number
  // A server card may be a Classic SK_1 close (`classic`, X408); the browser's own records are fun/ranked.
  mode: Mode | PositionMode
  reason: string
  closedAt: number
  pnlNet: number
  pnlPct: number
  size: number
  server: ServerTrade | null
}

export const fromServer = (t: ServerTrade): ProfileTrade => ({
  id: t.id,
  marketId: t.marketId,
  side: t.side,
  leverage: t.leverage,
  mode: t.mode,
  reason: t.reason,
  closedAt: Date.parse(t.closedAt),
  pnlNet: t.pnlNetUsd,
  pnlPct: t.pnlPct,
  size: t.sizeUsd,
  server: t,
})

export const fromLocal = (t: SignedTrade): ProfileTrade => ({
  id: t.id,
  marketId: t.marketId,
  side: t.side,
  leverage: t.leverage,
  mode: t.mode ?? 'fun',
  reason: t.reason,
  closedAt: t.closedAt,
  pnlNet: t.pnlNet,
  pnlPct: t.pnlPct,
  size: t.size,
  server: null,
})

// "Verify signatures": only a server card can come back valid; a browser record is not even asked about.
export async function checkAll(rows: readonly ProfileTrade[], verify: (t: ServerTrade) => Promise<Verdict>): Promise<{ ok: number; total: number }> {
  const verdicts = await Promise.all(rows.map((r) => (r.server ? verify(r.server) : Promise.resolve(null))))
  return { ok: verdicts.filter((v) => v === 'valid').length, total: rows.length }
}

// "Change one number": the best trade's net PnL moved by $1, checked against the server's key as the server signed it.
export async function tamperCheck(t: ServerTrade, key: SigningKey | null, subtle?: SubtleCrypto | null): Promise<{ from: number; to: number; verdict: Verdict }> {
  const to = Math.round((t.pnlNetUsd + 1) * 100) / 100
  const verdict = await verifyServerTrade({ ...t, pnlNetUsd: to }, key, subtle)
  return { from: t.pnlNetUsd, to, verdict }
}

// The card's signature line: the server key of the newest signed card; the server's own "no key" line when none is
// signed; this browser's line when the record is the browser's.
export function cardSignatureLine(rows: readonly ProfileTrade[], source: TerminalSource): { key: string; keyId?: string } {
  if (source !== 'server') return { key: 'terminalScreen:history.local' }
  if (rows.length === 0) return { key: 'card.signed', keyId: '—' }
  const keyId = rows.find((r) => r.server?.signatureKeyId != null)?.server?.signatureKeyId
  return keyId ? { key: 'card.signed', keyId } : { key: 'terminalScreen:history.unsigned' }
}

// The whole record, newest first: `next` is followed to the last page. Any page that fails fails the whole record,
// so a part is never shown as the whole; a cursor that comes back again ends the walk. A page that holds a card this
// build cannot read (an unreadable row, X408) is a failed page here too: the stats would leave it out silently.
export const RECORD_PAGE = 50

type PageFetch = (limit: number, cursor?: string, signal?: AbortSignal) => Promise<ApiResult<TradePage>>

export async function fetchFullRecord(fetchPage: PageFetch = fetchTrades, signal?: AbortSignal): Promise<Said<ServerTrade[]>> {
  const items: ServerTrade[] = []
  const ids = new Set<string>()
  const cursors = new Set<string>()
  let cursor: string | undefined
  for (;;) {
    const r = await fetchPage(RECORD_PAGE, cursor, signal)
    if (!r.ok) return { data: null, failure: { reason: r.reason, ...(r.code ? { code: r.code } : {}) } }
    if (r.data.rows.some(isUnreadable)) return { data: null, failure: { reason: 'malformed' } }
    for (const t of r.data.items) {
      if (ids.has(t.id)) continue
      ids.add(t.id)
      items.push(t)
    }
    const next = r.data.next
    if (!next || cursors.has(next)) return { data: items }
    cursors.add(next)
    cursor = next
  }
}

// Asked when the Profile opens and again when the session changes. undefined = not answered yet. 'local' asks nothing.
export function useServerRecord(): Said<ServerTrade[]> | undefined {
  const uid = useSession((s) => s.uid)
  const [record, setRecord] = useState<Said<ServerTrade[]>>()
  useEffect(() => {
    if (TERMINAL_SOURCE !== 'server') return
    setRecord(undefined)
    if (!uid) {
      setRecord({ data: null, failure: { reason: 'signed-out' } })
      return
    }
    const controller = new AbortController()
    void fetchFullRecord(fetchTrades, controller.signal).then((r) => {
      if (!controller.signal.aborted) setRecord(r)
    })
    return () => controller.abort()
  }, [uid])
  return record
}
