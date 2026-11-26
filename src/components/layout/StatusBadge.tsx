import { useTranslation } from '../../i18n'
import type { FeedStatus } from '../../sim/prices'
import { useFeedStatus } from '../../store/prices'

// The one feed badge: LIVE while the game server delivers prices, OFFLINE when it does not.
// LAST TRADE (X135): prices still flow, this coin has not traded for its threshold. Calm and framed, no alarm colour.
export function StatusBadge({ status }: { status: FeedStatus }) {
  const { t } = useTranslation()
  if (status === 'live') {
    return (
      <span className="flex items-center gap-1.5 rounded-sm border border-data-dim px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-data">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-data" />
        {t('terminalScreen:feed.live')}
      </span>
    )
  }
  if (status === 'offline') {
    return (
      <span className="flex items-center gap-1.5 rounded-sm border border-ember px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-ember">
        <span className="h-1.5 w-1.5 rounded-full bg-ember" />
        {t('terminalScreen:feed.offline')}
      </span>
    )
  }
  if (status === 'lastTrade') {
    return <span className="rounded-sm border border-line px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-amber-dim">{t('terminalScreen:feed.lastTrade')}</span>
  }
  // X302 (iOS SKCanliRozeti.baglaniyor, Server rozet.json `baglaniyor`): before the first answer — muted, no pulse.
  if (status === 'connecting') {
    return <span className="px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-amber-faint" data-feed-state="connecting">{t('terminalScreen:feed.connecting')}</span>
  }
  return <span className="px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-amber-faint">…</span>
}

export function SymbolStatusBadge({ symbol }: { symbol: string }) {
  return <StatusBadge status={useFeedStatus(symbol)} />
}
