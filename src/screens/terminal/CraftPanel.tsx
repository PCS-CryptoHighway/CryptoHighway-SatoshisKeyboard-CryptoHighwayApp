import { Link } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { Info } from '../../components/info/Info'
import { fmtDuration, fmtInt, fmtKeys, fmtNum, fmtNumber, fmtPct, KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { useSession } from '../../api/session'
import type { LaneBoard } from '../../api/sk'
import { CROWD_SOURCE, useServerLaneBoard } from '../../store/crowd'
import { useGame } from '../../store/store'
import { TERMINAL_SOURCE, refreshPrivacy, setServerPrivacy, useServerTerminal } from '../../store/sunucu/terminal'
import { serverRefusal } from './OrderPanel'
import { pushToast } from '../../components/fx/toastStore'
import { AccountGate } from '../../components/wallet/AccountGate'
import { currentLang } from '../../i18n/lang'
import { printedTone } from '../../theme/yon'

type PrivacyKey = 'hideLive' | 'blockCopy'

// The board privacy as the game server keeps it (GET/PUT /sk/terminal/privacy, S2-b'): a box shows the server's
// state and changes only when the server has written the new one. No answer yet → the boxes are not drawn.
function ServerPrivacy({ labels }: { labels: readonly (readonly [PrivacyKey, string])[] }) {
  const { t } = useTranslation('terminalScreen')
  const uid = useSession((s) => s.uid)
  const privacy = useServerTerminal((s) => s.privacy)
  useEffect(() => {
    if (!uid) return
    const c = new AbortController()
    void refreshPrivacy(c.signal)
    return () => c.abort()
  }, [uid])
  if (!uid) return null
  if (!privacy) return <span className="text-amber-faint">{t('server.asking')}</span>
  if (!privacy.data) return <span className="text-amber-faint">{serverRefusal(privacy.failure, { market: '' })}</span>
  const state = privacy.data
  const change = async (key: PrivacyKey, on: boolean) => {
    const r = await setServerPrivacy({ [key]: on })
    if (!r.ok) pushToast({ tone: 'risk', title: serverRefusal(r, { market: '' }) })
  }
  return (
    <>
      {labels.map(([key, label]) => (
        <label key={key} className="flex cursor-pointer items-center gap-1.5 text-amber-dim">
          <input type="checkbox" data-server-privacy={key} checked={state[key]} onChange={(e) => void change(key, e.target.checked)} className="accent-amber" />
          {label}
        </label>
      ))}
    </>
  )
}

const THIN_GAP = 0.5

// `reward`: what this place would pay at the cutoff, when the server says it (the lane boards do not yet: not drawn).
// `noBoard`: the server gave no board for this lane, which is not the same as "no Ranked trade yet".
function LaneRow({ label, info, rank, value, reward, ghost, noBoard, asking }: { label: string; info: 'craft.lanes' | 'craft.team'; rank: number | null; value: number | null; reward?: number; ghost: { handle: string; value: number } | null; noBoard?: boolean; asking?: boolean }) {
  const { t } = useTranslation('terminalScreen')
  const gap = ghost && value != null ? ghost.value - value : null
  return (
    <div className="rounded-md border border-line bg-black/40 p-2.5">
      <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-amber-dim">
        <span>{label}</span>
        <Info id={info} />
      </div>
      <div className="mt-1 flex items-end justify-between gap-2">
        <span className="font-forge text-2xl font-bold tabular-nums text-amber">{rank ? `#${fmtInt(rank, currentLang())}` : '—'}</span>
        <span className="text-right text-xs tabular-nums">
          <span className={value != null ? printedTone(fmtPct(value, currentLang())) : 'text-data'}>{value != null ? fmtPct(value, currentLang()) : asking ? '…' : noBoard ? t('ranked.noBoard') : t('terminal:kulvar.islemYok')}</span>
          <span className="block text-[10px] text-amber-dim">{reward === undefined ? '' : reward > 0 ? t('ranked.rewardIfNow', { keys: fmtKeys(Math.round(reward * KEY_PER_KEYS), currentLang()) }) : rank ? t('ranked.outsideTop') : ''}</span>
        </span>
      </div>
      {ghost && gap != null && (
        <div className={`mt-2 flex items-center justify-between gap-2 rounded-sm border border-dashed px-2 py-1 text-[11px] opacity-70 ${gap < THIN_GAP ? 'animate-pulse border-amber-dim' : 'border-line'}`}>
          <span className="truncate text-amber-dim">
            {t('ranked.ahead', { handle: ghost.handle })} <Info id="craft.ghost" />
          </span>
          <span className="shrink-0 tabular-nums text-amber">{t('ranked.points', { gap: gap < 0.005 ? `<${fmtNum(0.01, currentLang(), 2)}` : fmtNumber(gap, currentLang(), { min: 2, max: 2 }, true) })}</span>
        </div>
      )}
    </div>
  )
}

// The player's place on one of the server's lanes: rank and score from its `me` row, and the real player just above
// (the row one rank higher, when the server listed it) as the gap to close. Nothing here is computed in the browser.
type LaneView = { rank: number | null; value: number | null; ghost: { handle: string; value: number } | null; noBoard: boolean; asking: boolean }
function laneView(board: LaneBoard | null | undefined): LaneView {
  if (!board) return { rank: null, value: null, ghost: null, noBoard: board === null, asking: board === undefined }
  const me = board.me
  const above = me ? board.rows.find((r) => r.rank === me.rank - 1 && !r.you) : undefined
  return { rank: me?.rank ?? null, value: me?.score ?? null, ghost: above ? { handle: above.handle, value: above.score } : null, noBoard: false, asking: false }
}

// The Ranked lanes as the game server scores them (GET /sk/boards, store/crowd.ts). Without the server's crowd
// source or a session, nothing is asked: one line says so, and no lane is drawn from the browser's own trades.
export function CraftPanel() {
  const { t } = useTranslation('terminalScreen')
  const wallet = useGame((s) => s.wallet)
  const privacy = useGame((s) => s.craftPrivacy)
  const privacyLabels = [
    ['hideLive', t('terminal:kulvar.canliGizle')],
    ['blockCopy', t('terminal:kulvar.kopyaEngelle')],
  ] as const
  const windowStart = useGame((s) => s.competition.windowStart)
  const uid = useSession((s) => s.uid)
  const now = useClockNow(1_000)
  const asked = CROWD_SOURCE === 'server' && uid != null
  const tradeAvg = useServerLaneBoard(asked ? 'tradeAvg' : null)
  const account = useServerLaneBoard(asked ? 'account' : null)
  const team = useServerLaneBoard(asked ? 'team' : null)
  const lastPulse = useRef(0)
  const lanes = { tradeAvg: laneView(tradeAvg), account: laneView(account), team: laneView(team) }
  // The cutoff is the server's when it has said it; until then the rule's own UTC hour.
  const cutoffAt = tradeAvg?.cutoffAt ? Date.parse(tradeAvg.cutoffAt) : nextCutoffAt(windowStart)

  // A thin gap to the real player above beats like a heart, at most every six seconds.
  const gaps = [lanes.tradeAvg, lanes.account].map((l) => (l.ghost && l.value != null ? l.ghost.value - l.value : Infinity))
  const thin = Math.min(...gaps) < THIN_GAP
  useEffect(() => {
    if (!thin || performance.now() - lastPulse.current < 6_000) return
    lastPulse.current = performance.now()
    play('heartbeat', { gain: 0.35 })
  }, [thin, now])

  return (
    <section className="flex flex-col gap-2.5 rounded-md border border-amber-rule bg-black/60 p-3">
      <h2 className="flex items-center justify-between text-[10px] tracking-[0.25em] text-amber-dim">
        <span>{t('terminal:kulvar.baslik')}</span>
        <span className="flex items-center gap-1.5 tabular-nums text-amber">
          {t('ranked.cutoffIn', { time: fmtDuration(cutoffAt - now) })} <Info id="craft.cutoff" />
        </span>
      </h2>
      {!asked ? (
        <AccountGate line={t('ranked.signedOut')} framed={false} className="text-xs" />
      ) : (
        <>
          <LaneRow label={t('terminal:kulvar.islemOrt')} info="craft.lanes" {...lanes.tradeAvg} />
          <LaneRow label={t('terminal:kulvar.hesap')} info="craft.lanes" {...lanes.account} />
          <div className="rounded-md border border-line bg-black/40 p-2.5 text-xs">
            <div className="flex items-center justify-between text-[10px] tracking-[0.2em] text-amber-dim">
              <span>{t('ranked.team', { name: t('ranked.yourTeam') })}</span>
              <Info id="craft.team" />
            </div>
            <div className="mt-1 flex items-end justify-between gap-2">
              <span className="font-forge text-2xl font-bold tabular-nums">{lanes.team.rank ? `#${fmtInt(lanes.team.rank, currentLang())}` : '—'}</span>
              <span className="text-right text-[11px] tabular-nums text-amber-dim">
                {lanes.team.value != null ? fmtPct(lanes.team.value, currentLang()) : lanes.team.asking ? '…' : lanes.team.noBoard ? t('ranked.noBoard') : t('ranked.teamNoTrades')}
              </span>
            </div>
          </div>
        </>
      )}
      {(TERMINAL_SOURCE === 'server' || wallet) && (
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {TERMINAL_SOURCE === 'server' ? (
            <ServerPrivacy labels={privacyLabels} />
          ) : (
            privacyLabels.map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center gap-1.5 text-amber-dim">
                <input type="checkbox" checked={privacy[key]} onChange={(e) => useGame.getState().setCraftPrivacy({ [key]: e.target.checked })} className="accent-amber" />
                {label}
              </label>
            ))
          )}
          <Info id="craft.privacy" />
          <Link to="/leaderboards" className="ml-auto text-amber underline-offset-2 hover:underline">
            {t('terminal:kulvar.tahtalar')}
          </Link>
        </div>
      )}
    </section>
  )
}
