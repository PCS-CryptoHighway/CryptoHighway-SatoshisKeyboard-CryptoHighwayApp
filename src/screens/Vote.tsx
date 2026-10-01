import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { Dialog } from 'radix-ui'
import { useMemo, useState } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../core/clock'
import { KEY_PER_KEYS, fmtKeys } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { hallOfChampions, pastResults, proposals, voteWeek, voteWeightKey, type Proposal, type VoteOption } from '@ch/sk-core/rules/community'
import { utcMidnight } from '@ch/sk-core/rules/competition'
import { useGame } from '../store/store'
import { useTranslation } from '../i18n'

function fmtSpan(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3_600)
  const m = Math.floor((s % 3_600) / 60)
  return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`
}

// Topic labels: `vote.topic.<topic>` in the community catalog.

export function Vote() {
  const { t } = useTranslation('community')
  const seed = useGame((s) => s.worldSeed)
  const anchorMs = useGame((s) => s.wallet?.connectedAt ?? s.trialStartedAt)
  const keyboards = useGame((s) => s.keyboards)
  const keyBalance = useGame((s) => s.balances.key)
  const votes = useGame((s) => s.votes)
  const wallet = useGame((s) => s.wallet)
  const now = useClockNow(1_000)
  const [target, setTarget] = useState<{ proposal: Proposal; option: VoteOption } | null>(null)
  const [lock, setLock] = useState('0')

  const anchor = utcMidnight(anchorMs ?? now)
  const hall = useMemo(() => hallOfChampions(seed, anchor, DEMO.seasons.lengthDays), [seed, anchor])
  const champs = useMemo(() => {
    const winners = (hall.seasons[0]?.champions ?? []).filter((c) => !c.disqualified)
    const a = winners.find((c) => c.lane === 'tradeAvg')
    const b = winners.find((c) => c.lane === 'account')
    return { tradeAvg: a?.handle ?? '@champion', account: b?.handle ?? '@champion', designs: [a?.design?.name ?? 'Night Ledger', b?.design?.name ?? 'Cold Start'] as [string, string] }
  }, [hall])
  const week = voteWeek(now)
  const list = useMemo(() => proposals(seed, week.opensAt, champs), [seed, week.opensAt, champs])
  const past = useMemo(() => pastResults(seed, week.opensAt, champs), [seed, week.opensAt, champs])

  const forgeKey = keyboards.filter((k) => k.trialEndsAt == null).reduce((n, k) => n + k.keysSpent, 0)
  const lockedNow = votes.filter((v) => !v.returned).reduce((n, v) => n + v.lockedKey, 0)
  const lockKey = Math.max(0, Math.round((Number.parseFloat(lock) || 0) * KEY_PER_KEYS))
  const weight = voteWeightKey(forgeKey, lockKey)
  const tooMuch = lockKey > keyBalance

  const confirm = () => {
    if (!target) return
    const result = useGame.getState().castVote({ proposalId: target.proposal.id, optionId: target.option.id, lockedKey: lockKey, weightKey: weight, at: clock.now(), endsAt: target.proposal.endsAt })
    if (result === 'ok') {
      play('stamp', { gain: 0.7 })
      setTarget(null)
    } else {
      play('hiss', { gain: 0.5 })
    }
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('vote.eyebrow')} <Info id="vote.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('vote.title')}</h1>
            <p className="mt-1 max-w-[62ch] text-sm text-amber/85">{t('vote.lead')}</p>
          </div>
          <p className="flex items-center gap-1.5 text-sm tabular-nums text-amber-dim">
            {t('vote.closesIn')} <b className="text-amber">{fmtSpan(week.endsAt - now)}</b> <Info id="vote.page" />
          </p>
        </header>

        <section className="mb-5 grid gap-px overflow-hidden rounded-lg border border-line bg-line text-xs sm:grid-cols-4">
          <div className="bg-panel px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
              {t('vote.forgeKeys')} <Info id="vote.weight" />
            </p>
            <p className="text-lg font-bold tabular-nums text-amber">{fmtKeys(forgeKey, 2)}</p>
            <p className="text-[10px] text-amber-faint">{t('vote.forgeKeysSub')}</p>
          </div>
          <div className="bg-panel px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
              {t('vote.locked')} <Info id="vote.lock" />
            </p>
            <p className="text-lg font-bold tabular-nums text-amber">{fmtKeys(lockedNow, 2)}</p>
            <p className="text-[10px] text-amber-faint">{t('vote.lockedSub')}</p>
          </div>
          <div className="bg-panel px-3 py-2.5">
            <p className="text-[10px] tracking-[0.15em] text-amber-dim">{t('vote.inWallet')}</p>
            <p className="text-lg font-bold tabular-nums text-amber">{fmtKeys(keyBalance, 2)}</p>
            <p className="text-[10px] text-amber-faint">{t('vote.inWalletSub')}</p>
          </div>
          <div className="bg-panel px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
              {t('vote.company')} <Info id="vote.company" />
            </p>
            <p className="text-lg font-bold tabular-nums text-amber">0 KEYS</p>
            <p className="text-[10px] text-amber-faint">{t('vote.companySub')}</p>
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          {list.map((p) => {
            const mine = votes.find((v) => v.proposalId === p.id) ?? null
            const total = p.options.reduce((n, o) => n + o.botKey, 0) + (mine?.weightKey ?? 0)
            return (
              <section key={p.id} className="rounded-lg border border-line bg-panel p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t(`vote.topic.${p.topic}`)}</p>
                  <span className={`flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.15em] ${p.appliedBy === 'code' ? 'border-data text-data' : 'border-amber-dim text-amber-dim'}`}>
                    {p.appliedBy === 'code' ? t('vote.byCode') : t('vote.publicWord')}
                    {p.topic === 'markets' ? <Info id="vote.markets" /> : null}
                  </span>
                </div>
                <h2 className="mt-1 text-sm font-bold text-amber">{p.title}</h2>
                <p className="text-[10px] text-amber-faint">{t('vote.options', { by: p.preparedBy })}</p>
                <ul className="mt-2 space-y-1.5">
                  {p.options.map((o) => {
                    const w = o.botKey + (mine?.optionId === o.id ? mine.weightKey : 0)
                    const share = total > 0 ? w / total : 0
                    const chosen = mine?.optionId === o.id
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          disabled={mine != null || !wallet}
                          onPointerDown={() => {
                            setLock('0')
                            setTarget({ proposal: p, option: o })
                          }}
                          className={`relative w-full overflow-hidden rounded-sm border px-2 py-1.5 text-left disabled:cursor-default ${chosen ? 'border-amber' : 'border-line enabled:hover:border-amber-dim'}`}
                        >
                          <motion.span aria-hidden="true" className={`absolute inset-y-0 left-0 w-full origin-left ${chosen ? 'bg-amber/20' : 'bg-amber/8'}`} initial={false} animate={{ scaleX: share }} transition={{ duration: 0.7 }} />
                          <span className="relative flex items-center justify-between gap-2">
                            <span className="min-w-0">
                              <span className="block truncate font-bold text-amber">
                                {o.label}
                                {chosen ? t('vote.yourVote') : ''}
                              </span>
                              <span className="block text-[10px] text-amber-dim">{o.detail}</span>
                            </span>
                            <span className="shrink-0 text-right tabular-nums">
                              <span className="block text-amber">{(share * 100).toFixed(1)}%</span>
                              <span className="block text-[10px] text-amber-dim">{fmtKeys(w, 0)}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {p.topic === 'cosmetic' && (
                  <p className="mt-2 flex items-center gap-1.5 text-[10px] text-amber-dim">
                    {t('vote.fromChampions')} <Info id="hall.design" />{' '}
                    <Link to="/hall" className="text-amber underline decoration-amber-dim underline-offset-2">
                      {t('vote.hallLink')}
                    </Link>
                  </p>
                )}
                {mine && (
                  <p className="mt-2 text-[10px] tabular-nums text-amber">
                    {t('vote.yourWeight', { weight: fmtKeys(mine.weightKey, 2), locked: fmtKeys(mine.lockedKey, 2) })}
                  </p>
                )}
              </section>
            )
          })}
        </div>
        {!wallet && <p className="mt-3 text-xs text-amber-dim">{t('vote.connect')}</p>}

        <section className="mt-6 rounded-lg border border-line bg-panel p-3 text-xs">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
            {t('vote.results')} <Info id="vote.results" />
          </p>
          {/* KARAR 21: last week's result is real players' votes on the game server; none before it. */}
          {past.length === 0 && <p className="mt-2 text-amber-dim">{t('vote.noResults')}</p>}
          <ul className="mt-2 divide-y divide-line/60">
            {past.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block text-[10px] tracking-[0.15em] text-amber-faint">{t(`vote.topic.${r.topic}`)}</span>
                  <span className="text-amber">
                    {r.topic === 'markets'
                      ? t('vote.nextSet', {
                          markets: [...r.options]
                            .sort((a, b) => b.botKey - a.botKey)
                            .slice(0, 4)
                            .map((o) => o.label)
                            .join(', '),
                        })
                      : t('vote.won', { label: r.winner.label, share: (r.share * 100).toFixed(0) })}
                  </span>
                </span>
                <span className={`rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.15em] ${r.appliedBy === 'code' ? 'border-data text-data' : 'border-amber-dim text-amber-dim'}`}>
                  {r.appliedBy === 'code' ? t('vote.appliedAuto') : t('vote.publicWord')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <Dialog.Root open={target != null} onOpenChange={(o) => !o && setTarget(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/80" />
          <Dialog.Content className="fixed inset-x-0 bottom-0 z-[61] rounded-t-lg border-t border-amber bg-ink p-5 font-mono text-amber sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[460px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border">
            <Dialog.Title className="font-forge text-xl font-bold">{t('vote.dialogTitle', { label: target?.option.label ?? '' })}</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-amber-dim">{target?.proposal.title}</Dialog.Description>
            <label className="mt-4 block text-[10px] tracking-[0.2em] text-amber-dim" htmlFor="vote-lock">
              {t('vote.lockLabel')}
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                id="vote-lock"
                inputMode="decimal"
                value={lock}
                onChange={(e) => setLock(e.target.value.replace(/[^0-9.]/g, ''))}
                className="w-full rounded-sm border border-line bg-panel px-2 py-1.5 tabular-nums text-amber outline-none focus:border-amber"
              />
              <span className="text-xs text-amber-dim">KEYS</span>
            </div>
            <div className="mt-2 flex gap-1">
              {[0, 1, 5, 10].map((n) => (
                <button key={n} type="button" onPointerDown={() => setLock(String(n))} className="rounded-sm border border-line px-2 py-0.5 text-[10px] text-amber-dim hover:text-amber">
                  {n}
                </button>
              ))}
              <button type="button" onPointerDown={() => setLock(String(Math.floor(keyBalance / 1_000_000) / 100))} className="rounded-sm border border-line px-2 py-0.5 text-[10px] text-amber-dim hover:text-amber">
                {t('vote.all')}
              </button>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-y-1 text-xs tabular-nums">
              <dt className="text-amber-dim">{t('vote.dlForge')}</dt>
              <dd className="text-right">{fmtKeys(forgeKey, 2)}</dd>
              <dt className="text-amber-dim">{t('vote.dlLocked')}</dt>
              <dd className="text-right">{fmtKeys(lockKey, 2)}</dd>
              <dt className="flex items-center gap-1.5 font-bold">
                {t('vote.dlWeight')} <Info id="vote.weight" />
              </dt>
              <dd className="text-right font-bold">{fmtKeys(weight, 2)}</dd>
            </dl>
            <p className="mt-2 text-[10px] text-amber-dim">{t('vote.lockNote')}</p>
            {weight <= 0 && <p className="mt-2 text-[11px] text-ember">{t('vote.noWeight')}</p>}
            {tooMuch && <p className="mt-2 text-[11px] text-ember">{t('vote.youHave', { n: fmtKeys(keyBalance, 2) })}</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={weight <= 0 || tooMuch} onPointerDown={confirm} className="pressable flex-1 rounded-md bg-amber px-3 py-2.5 font-bold text-ink disabled:opacity-40">
                {t('vote.confirm')}
              </button>
              <Dialog.Close className="rounded-md border border-line px-3 py-2 text-sm text-amber">{t('common:cancel')}</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
