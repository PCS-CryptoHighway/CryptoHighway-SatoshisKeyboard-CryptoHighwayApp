import { Info } from '../../components/info/Info'
import { StatusBadge } from '../../components/layout/StatusBadge'
import { MARKET_BY_ID, type MarketId } from '../../config/markets'
import { useTerminal } from './terminalStore'

type Card = { mintOff: boolean; freezeOff: boolean; top10: number; organicBuyers: number; organicScore: number; verified: boolean }

// The game server does not carry token facts yet: no card, and nothing is made up in its place.
function tokenFacts(_id: MarketId): Card | null {
  return null
}

// Token report card next to the market. Information only: it doesn't filter markets.
export function TokenCard() {
  const marketId = useTerminal((s) => s.marketId)
  const card = tokenFacts(marketId)
  const rows: Array<[string, string, boolean | null]> = card
    ? [
        ['Mint authority', card.mintOff ? 'off' : 'on', card.mintOff],
        ['Freeze authority', card.freezeOff ? 'off' : 'on', card.freezeOff],
        ['Top 10 holders', `${card.top10}%`, card.top10 < 30],
        ['Organic buyers, 24 h', card.organicBuyers.toLocaleString('en-US'), true],
        ['Organic score', `${card.organicScore} / 100`, card.organicScore >= 70],
        ['Jupiter verified', card.verified ? 'yes' : 'no', card.verified],
      ]
    : ['Mint authority', 'Freeze authority', 'Top 10 holders', 'Organic buyers, 24 h', 'Organic score', 'Jupiter verified'].map((label) => [label, '—', null])
  return (
    <section className="rounded-md border border-line bg-panel p-3 text-[11px]">
      <h2 className="mb-1.5 flex items-center justify-between gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>TOKEN REPORT CARD · {MARKET_BY_ID[marketId].id}</span>
        <span className="flex items-center gap-1.5">
          {!card && <StatusBadge status="offline" />}
          <Info id="token.card" />
        </span>
      </h2>
      <dl className="space-y-1">
        {rows.map(([label, value, good]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-amber-dim">{label}</dt>
            <dd className={`tabular-nums ${good == null ? 'text-amber-dim' : good ? 'text-data' : 'text-ember'}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {!card && <p className="mt-1.5 text-[11px] text-amber-dim">No token facts yet. They appear here once the game server carries them.</p>}
    </section>
  )
}
