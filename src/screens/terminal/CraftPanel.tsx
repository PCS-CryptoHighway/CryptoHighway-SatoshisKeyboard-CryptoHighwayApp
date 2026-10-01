import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { Info } from '../../components/info/Info'
import { clock } from '../../core/clock'
import { fmtDuration, fmtInt, fmtKeys, fmtPct, KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { callSim } from '../../sim/bridge'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import type { SimResults } from '@ch/sk-core/rules/protocol'
import { useGame } from '../../store/store'

type Boards = SimResults['craftBoards']

const THIN_GAP = 0.5

function LaneRow({ label, info, rank, value, reward, ghost }: { label: string; info: 'craft.lanes' | 'craft.team'; rank: number | null; value: number | null; reward: number; ghost: { handle: string; value: number } | null }) {
  const { t } = useTranslation('terminal')
  const gap = ghost && value != null ? ghost.value - value : null
  return (
    <div className="rounded-md border border-line bg-black/40 p-2.5">
      <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-amber-dim">
        <span>{label}</span>
        <Info id={info} />
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <span className="font-forge text-2xl font-bold tabular-nums text-amber">{rank ? `#${fmtInt(rank)}` : '—'}</span>
        <span className="text-right text-xs tabular-nums">
          <span className={value != null && value < 0 ? 'text-ember' : 'text-data'}>{value != null ? fmtPct(value) : t('ranked.noTrade')}</span>
          <span className="block text-[10px] text-amber-dim">{reward > 0 ? t('ranked.rewardIfNow', { keys: fmtKeys(Math.round(reward * KEY_PER_KEYS), 2) }) : rank ? t('ranked.outsideTop') : ''}</span>
        </span>
      </div>
      {ghost && gap != null && (
        <div className={`mt-2 flex items-center justify-between gap-2 rounded-sm border border-dashed px-2 py-1 text-[11px] opacity-70 ${gap < THIN_GAP ? 'animate-pulse border-amber-dim' : 'border-line'}`}>
          <span className="truncate text-amber-dim">
            {t('ranked.ahead', { handle: ghost.handle })} <Info id="craft.ghost" />
          </span>
          <span className="shrink-0 tabular-nums text-amber">{t('ranked.points', { gap: gap < 0.005 ? '<0.01' : `+${gap.toFixed(2)}` })}</span>
        </div>
      )}
    </div>
  )
}

export function CraftPanel() {
  const { t } = useTranslation('terminal')
  const wallet = useGame((s) => s.wallet)
  const privacy = useGame((s) => s.craftPrivacy)
  const windowStart = useGame((s) => s.competition.windowStart)
  const now = useClockNow(1_000)
  const [boards, setBoards] = useState<Boards | null>(null)
  const lastPulse = useRef(0)

  useEffect(() => {
    let cancelled = false
    const refresh = () => {
      const s = useGame.getState()
      if (!s.wallet) return
      const start = s.competition.windowStart
      const kb = s.keyboards.find((k) => k.id === s.equippedId && k.trialEndsAt == null)
      void callSim('craftBoards', {
        seed: s.worldSeed,
        windowStart: start,
        now: clock.now(),
        top: 0,
        player: {
          handle: s.wallet.handle,
          tier: kb?.tier ?? 'standard',
          plus: kb?.plus ?? 0,
          startBalance: s.competition.startBalance,
          teamId: s.competition.teamId,
          trades: s.history
            .filter((t) => t.mode === 'ranked' && !t.waived && t.closedAt >= start)
            .map((t) => ({ pnlPct: t.pnlPct, pnlNet: t.pnlNet, notional: t.size, closedAt: t.closedAt })),
        },
      }).then((b) => {
        if (cancelled) return
        setBoards(b)
        const gaps = [b.tradeAvg, b.account].map((l) => (l.ghost && l.you ? l.ghost.value - l.you.value : Infinity))
        if (Math.min(...gaps) < THIN_GAP && performance.now() - lastPulse.current > 6_000) {
          lastPulse.current = performance.now()
          play('heartbeat', { gain: 0.35 })
        }
      })
    }
    refresh()
    const id = window.setInterval(refresh, 2_000)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [wallet, windowStart])

  const team = boards?.team
  return (
    <section className="flex flex-col gap-2.5 rounded-md border border-amber-faint bg-black/60 p-3">
      <h2 className="flex items-center justify-between text-[10px] tracking-[0.25em] text-amber-dim">
        <span>{t('ranked.title')}</span>
        <span className="flex items-center gap-1.5 tabular-nums text-amber">
          {t('ranked.cutoffIn', { time: fmtDuration(nextCutoffAt(windowStart) - now) })} <Info id="craft.cutoff" />
        </span>
      </h2>
      {!wallet ? (
        <p className="text-xs text-amber-dim">{t('ranked.connect')}</p>
      ) : (
        <>
          <LaneRow label={t('ranked.lane.tradeAvg')} info="craft.lanes" rank={boards?.tradeAvg.you?.rank ?? null} value={boards?.tradeAvg.you?.value ?? boards?.own?.tradeAvg ?? null} reward={boards?.tradeAvg.yourReward ?? 0} ghost={boards?.tradeAvg.ghost ?? null} />
          <LaneRow label={t('ranked.lane.account')} info="craft.lanes" rank={boards?.account.you?.rank ?? null} value={boards?.account.you?.value ?? boards?.own?.account ?? null} reward={boards?.account.yourReward ?? 0} ghost={boards?.account.ghost ?? null} />
          <div className="rounded-md border border-line bg-black/40 p-2.5 text-xs">
            <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-amber-dim">
              <span>{t('ranked.team', { name: team?.you?.name ?? t('ranked.yourTeam') })}</span>
              <Info id="craft.team" />
            </div>
            <div className="mt-1 flex items-end justify-between gap-2">
              <span className="font-forge text-2xl font-bold tabular-nums">{team?.you ? `#${team.you.rank}` : '—'}</span>
              <span className="text-right text-[11px] tabular-nums text-amber-dim">
                {team?.you ? t('ranked.teamScore', { score: fmtPct(team.you.score), members: team.you.members }) : team && team.ranked == null ? t('ranked.teamFromServer') : t('ranked.teamNoTrades')}
                {team?.you && <span className="block text-amber">{team.yourShare > 0 ? t('ranked.yourShare', { share: (team.yourShare * 100).toFixed(0), keys: fmtKeys(Math.round(team.yourReward * KEY_PER_KEYS), 2) }) : t('ranked.notBestFive')}</span>}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            {(
              [
                ['hideLive', t('ranked.hideLive')],
                ['blockCopy', t('ranked.blockCopy')],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-1.5 text-amber-dim">
                <input type="checkbox" checked={privacy[key]} onChange={(e) => useGame.getState().setCraftPrivacy({ [key]: e.target.checked })} className="accent-amber" />
                {label}
              </label>
            ))}
            <Info id="craft.privacy" />
            <Link to="/leaderboards" className="ml-auto text-amber underline-offset-2 hover:underline">
              {t('ranked.leaderboards')}
            </Link>
          </div>
        </>
      )}
    </section>
  )
}
