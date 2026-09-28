import { Info } from '../../components/info/Info'
import { MARKET_BY_ID, type MarketId } from '../../config/markets'
import { createRng } from '../../core/rng'
import { useTranslation } from '../../i18n'
import { useGame } from '../../store/store'
import { useTerminal } from './terminalStore'

type Card = { mintOff: boolean; freezeOff: boolean; top10: number; organicBuyers: number; organicScore: number; verified: boolean }

function demoCard(seed: string, id: MarketId): Card {
  const rng = createRng(`${seed}:token-card:${id}`)
  return {
    mintOff: rng.chance(0.6),
    freezeOff: rng.chance(0.8),
    top10: Math.round(rng.range(8, 46)),
    organicBuyers: Math.round(rng.range(900, 42_000)),
    organicScore: Math.round(rng.range(62, 99)),
    verified: rng.chance(0.9),
  }
}

// Token report card next to the market. Information only: it doesn't filter markets.
export function TokenCard() {
  const { t } = useTranslation('terminal')
  const marketId = useTerminal((s) => s.marketId)
  const seed = useGame((s) => s.worldSeed)
  const card = demoCard(seed, marketId)
  const rows: Array<[string, string, boolean]> = [
    [t('token.mint'), card.mintOff ? t('token.off') : t('token.on'), card.mintOff],
    [t('token.freeze'), card.freezeOff ? t('token.off') : t('token.on'), card.freezeOff],
    [t('token.top10'), `${card.top10}%`, card.top10 < 30],
    [t('token.organicBuyers'), card.organicBuyers.toLocaleString('en-US'), true],
    [t('token.organicScore'), t('token.score', { score: card.organicScore }), card.organicScore >= 70],
    [t('token.verified'), card.verified ? t('token.yes') : t('token.no'), card.verified],
  ]
  return (
    <section className="rounded-md border border-line bg-panel p-3 text-[11px]">
      <h2 className="mb-1.5 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('token.title', { market: MARKET_BY_ID[marketId].id })}</span>
        <Info id="token.card" />
      </h2>
      <dl className="space-y-1">
        {rows.map(([label, value, good]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-amber-dim">{label}</dt>
            <dd className={`tabular-nums ${good ? 'text-data' : 'text-ember'}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-[9px] tracking-[0.2em] text-amber-faint">{t('token.badge')}</p>
    </section>
  )
}
