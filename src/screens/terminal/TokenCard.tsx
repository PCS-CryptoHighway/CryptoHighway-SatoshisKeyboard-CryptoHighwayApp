import { Info } from '../../components/info/Info'
import { StatusBadge } from '../../components/layout/StatusBadge'
import { MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import { useTranslation } from '../../i18n'
import { useFeedStatus } from '../../store/prices'
import { useTerminal } from './terminalStore'
import { fmtInt, fmtPercent } from '@ch/sk-core/core/format'
import { currentLang } from '../../i18n/lang'

type Card = { mintOff: boolean; freezeOff: boolean; top10: number; organicBuyers: number; organicScore: number; verified: boolean }

// The game server does not carry token facts yet: no card, and nothing is made up in its place.
function tokenFacts(_id: MarketId): Card | null {
  return null
}

// Token report card next to the market. Information only: it doesn't filter markets.
export function TokenCard() {
  const { t } = useTranslation('terminalScreen')
  const marketId = useTerminal((s) => s.marketId)
  const card = tokenFacts(marketId)
  // OFFLINE is the connection's word (DERSLER KARAR 93), and an unconnected source is not a lost connection: the
  // badge follows this market's price feed. Connecting an account brings no token facts either, so the line below
  // says what is true for everyone (Server `tokenKarti` 503 SOURCE_OFFLINE; iOS SKJetonKarti draws no badge).
  const feed = useFeedStatus(MARKET_BY_ID[marketId].symbol)
  const labels = [t('token.mint'), t('token.freeze'), t('token.top10'), t('token.organicBuyers'), t('token.organicScore'), t('token.verified')]
  const rows: Array<[string, string, boolean | null]> = card
    ? [
        [labels[0], card.mintOff ? t('token.off') : t('token.on'), card.mintOff],
        [labels[1], card.freezeOff ? t('token.off') : t('token.on'), card.freezeOff],
        [labels[2], fmtPercent(card.top10, currentLang(), { min: 0, max: 2 }), card.top10 < 30],
        [labels[3], fmtInt(card.organicBuyers, currentLang()), true],
        [labels[4], t('token.score', { score: card.organicScore }), card.organicScore >= 70],
        [labels[5], card.verified ? t('token.yes') : t('token.no'), card.verified],
      ]
    : labels.map((label) => [label, '—', null])
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px]">
      <h2 className="mb-1.5 flex items-center justify-between gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('terminal:jeton.baslik', { p1: MARKET_BY_ID[marketId].id })}</span>
        <span className="flex items-center gap-1.5">
          {!card && feed === 'offline' && <StatusBadge status="offline" />}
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
      {!card && <p className="mt-1.5 text-[11px] text-amber-dim">{t('token.offline')}</p>}
    </section>
  )
}
