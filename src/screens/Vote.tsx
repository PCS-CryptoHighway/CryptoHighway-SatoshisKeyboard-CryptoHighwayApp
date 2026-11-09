import { motion } from 'motion/react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import type { VoteOption, VoteProposal, VoteResult } from '../api/topluluk'
import { pushToast } from '../components/fx/toastStore'
import { ServerLine, refusalMsg } from '../components/community/ServerLine'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { decimalInputChars, fmtInt, fmtKeys, fmtPercent, KEY_PER_KEYS, parseDecimalInput, toInputText } from '@ch/sk-core/core/format'
import { currentLang } from '../i18n/lang'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { voteWeek, voteWeightKey } from '@ch/sk-core/rules/community'
import { castVoteOnServer, useServerLegend, useServerVote, useServerVoteResults } from '../store/sunucu/topluluk'
import { i18n, useTranslation } from '../i18n'

function fmtSpan(ms: number, t: (key: string, values: Record<string, string | number>) => string): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3_600)
  const m = Math.floor((s % 3_600) / 60)
  return t('span.dhm', { d, h: String(h).padStart(2, '0'), m: String(m).padStart(2, '0') })
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Topic labels: `vote.topic.<topic>` in the community catalog (the server's topics: theme · cosmetic · module · markets).
// The server's refusals of a vote (efsane.service.ts oyVer) the screen words itself.
const VOTE_REFUSALS = ['VOTE_CLOSED', 'ALREADY_VOTED', 'NO_KEYS', 'NO_WEIGHT', 'OPTION_NOT_FOUND', 'ACCOUNT_REQUIRED'] as const

function ResultRow({ r }: { r: VoteResult }) {
  const { t } = useTranslation('community')
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <span className="min-w-0">
        <span className="block text-[10px] tracking-[0.15em] text-amber-faint">
          {t(`vote.topic.${r.topic}`, { defaultValue: r.topic.toUpperCase() })} · {fmtDate(r.weekStart)}
        </span>
        <span className="block text-amber-dim">{r.title}</span>
        <span className="text-amber">
          {r.winner == null ? t('vote.noVotes') : r.tie ? t('vote.tie') : t('vote.won', { label: r.winner.label, share: fmtInt(r.winner.share * 100, currentLang()) })}
        </span>
        <span className="block text-[10px] tabular-nums text-amber-dim">{t('vote.resultWeight', { voters: fmtInt(r.voters, currentLang()), weight: fmtKeys(r.totalWeightKeyUnits, currentLang()) })}</span>
      </span>
      <span className={`rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.15em] ${r.appliedBy === 'code' ? 'border-data text-data' : 'border-amber-dim text-amber-dim'}`}>
        {r.appliedBy === 'code' ? t('vote.appliedAuto') : t('vote.publicWord')}
      </span>
    </li>
  )
}

export function Vote() {
  const { t } = useTranslation('community')
  // D8: proposals come only from the list the Reader wrote on the game server; weights and results are real players'.
  // No proposal is made up here, and none is drawn before the server's answer.
  const answer = useServerVote()
  const resultsAnswer = useServerVoteResults()
  // The player's KEYS balance, as the server counts it (null while KEYS are not in the game).
  const legendAnswer = useServerLegend()
  const vote = answer?.ok ? answer.data : null
  const results = resultsAnswer?.ok ? resultsAnswer.data.results : null
  const haveKeyUnits = legendAnswer?.ok ? legendAnswer.data.claim.haveKeyUnits : null
  const now = useClockNow(1_000)
  const [target, setTarget] = useState<{ proposal: VoteProposal; option: VoteOption } | null>(null)
  const [lock, setLock] = useState('0')
  const [busy, setBusy] = useState(false)

  // The week is the game's calendar rule (Monday 00:00 UTC to Monday); the server's own week wins once it answers.
  const endsAt = vote ? Date.parse(vote.week.endsAt) : voteWeek(now).endsAt
  const forgeKey = vote?.myWeight.forgeKeyUnits ?? 0
  const keysInGame = vote?.myWeight.keysAvailable ?? false
  const lockedNow = vote ? vote.proposals.reduce((n, p) => n + (p.myVote?.lockedKeyUnits ?? 0), 0) : 0
  const lockKey = keysInGame ? Math.max(0, Math.round((parseDecimalInput(lock, currentLang()) ?? 0) * KEY_PER_KEYS)) : 0
  const weight = voteWeightKey(forgeKey, lockKey)
  const tooMuch = haveKeyUnits != null && lockKey > haveKeyUnits
  // Without forge KEYS and without KEYS to lock, no vote can carry weight: the options are not buttons then (D3).
  const canWeigh = forgeKey > 0 || keysInGame

  const confirm = async () => {
    if (!target) return
    setBusy(true)
    const result = await castVoteOnServer(target.option.id, lockKey)
    setBusy(false)
    if (result.ok) {
      play('stamp', { gain: 0.7 })
      setTarget(null)
    } else {
      play('hiss', { gain: 0.5 })
      pushToast({ tone: 'risk', title: refusalMsg(result, VOTE_REFUSALS, 'community:vote.refused') })
    }
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('vote.eyebrowAdvisory')} <Info id="vote.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('vote.title')}</h1>
            <p className="mt-1 max-w-[62ch] text-sm text-amber/85">{t('vote.leadServer')}</p>
          </div>
          <p className="flex items-center gap-1.5 text-sm tabular-nums text-amber-dim">
            {t('vote.closesIn')} <b className="whitespace-nowrap text-amber">{fmtSpan(endsAt - now, t)}</b> <Info id="vote.page" />
          </p>
        </header>

        <section className="mb-5 grid grid-cols-[minmax(0,1fr)] gap-px overflow-hidden rounded-lg border border-line bg-line text-xs sm:grid-cols-4">
          <div className="bg-panel px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
              {t('vote.forgeKeys')} <Info id="vote.weight" />
            </p>
            <p className="text-lg font-bold tabular-nums text-amber">{vote ? fmtKeys(forgeKey, currentLang()) : '—'}</p>
            <p className="text-[10px] text-amber-faint">{t('vote.forgeKeysSub')}</p>
          </div>
          <div className="bg-panel px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
              {t('vote.locked')} <Info id="vote.lock" />
            </p>
            <p className="text-lg font-bold tabular-nums text-amber">{vote ? fmtKeys(lockedNow, currentLang()) : '—'}</p>
            <p className="text-[10px] text-amber-faint">{t('vote.lockedSub')}</p>
          </div>
          <div className="bg-panel px-3 py-2.5">
            <p className="text-[10px] tracking-[0.15em] text-amber-dim">{t('vote.inWallet')}</p>
            <p className="text-lg font-bold tabular-nums text-amber">{haveKeyUnits != null ? fmtKeys(haveKeyUnits, currentLang()) : '—'}</p>
            <p className="text-[10px] text-amber-faint">{vote && !keysInGame ? t('vote.keysNotInGame') : t('vote.inWalletSub')}</p>
          </div>
          <div className="bg-panel px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
              {t('vote.company')} <Info id="vote.company" />
            </p>
            <p className="text-lg font-bold tabular-nums text-amber">{fmtKeys(0, currentLang())}</p>
            <p className="text-[10px] text-amber-faint">{t('vote.companySub')}</p>
          </div>
        </section>

        {!vote && <ServerLine answer={answer} className="rounded-lg border border-line bg-panel p-3" />}
        {vote?.empty && <p className="rounded-lg border border-line bg-panel p-3 text-xs text-amber-dim">{t('vote.noProposal')}</p>}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          {vote?.proposals.map((p) => {
            const mine = p.myVote
            const total = p.options.reduce((n, o) => n + o.weightKeyUnits, 0)
            const open = now < Date.parse(p.endsAt)
            return (
              <section key={p.id} className="rounded-lg border border-line bg-panel p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t(`vote.topic.${p.topic}`, { defaultValue: p.topic.toUpperCase() })}</p>
                  <span className={`flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.15em] ${p.appliedBy === 'code' ? 'border-data text-data' : 'border-amber-dim text-amber-dim'}`}>
                    {p.appliedBy === 'code' ? t('vote.byCode') : t('vote.publicWord')}
                    {p.topic === 'markets' ? <Info id="vote.markets" /> : null}
                  </span>
                </div>
                <h2 className="mt-1 text-sm font-bold text-amber">{p.title}</h2>
                {p.body && <p className="mt-0.5 text-amber/85">{p.body}</p>}
                <ul className="mt-2 space-y-1.5">
                  {p.options.map((o) => {
                    const share = total > 0 ? o.weightKeyUnits / total : 0
                    const chosen = mine?.optionId === o.id
                    return (
                      <li key={o.id}>
                        <button
                          type="button"
                          disabled={mine != null || !open || !canWeigh}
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
                              {o.by && <span className="block text-[10px] text-amber-faint">{t('vote.optionBy', { by: o.by })}</span>}
                            </span>
                            <span className="shrink-0 text-right tabular-nums">
                              <span className="block text-amber">{fmtPercent(share * 100, currentLang(), { min: 1, max: 1 })}</span>
                              <span className="block text-[10px] text-amber-dim">{fmtKeys(o.weightKeyUnits, currentLang())}</span>
                              <span className="block text-[10px] text-amber-faint">{t('vote.voters', { count: o.voters })}</span>
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {mine && (
                  <p className="mt-2 text-[10px] tabular-nums text-amber">
                    {t('vote.yourWeight', { weight: fmtKeys(mine.weightKeyUnits, currentLang()), locked: fmtKeys(mine.lockedKeyUnits, currentLang()) })}
                  </p>
                )}
              </section>
            )
          })}
        </div>
        {vote && !vote.empty && !canWeigh && <p className="mt-3 text-xs text-amber-dim">{t('vote.noWeightNoKeys')}</p>}

        <section className="mt-6 rounded-lg border border-line bg-panel p-3 text-xs">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
            {t('vote.resultsReal')} <Info id="vote.results" />
          </p>
          <p className="mt-1 text-amber/85">{t('vote.advisory')}</p>
          {/* KARAR 21 · D8: past results are real players' weights from the game server; none before it. */}
          {!results && <ServerLine answer={resultsAnswer} className="mt-2" quiet />}
          {results?.length === 0 && <p className="mt-2 text-amber-dim">{t('vote.noResults')}</p>}
          <ul className="mt-2 divide-y divide-line/60">
            {results?.map((r) => <ResultRow key={r.id} r={r} />)}
          </ul>
        </section>
      </main>

      <Dialog.Root open={target != null} onOpenChange={(o) => !o && setTarget(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/80" />
          <Dialog.Content className="fixed inset-x-0 bottom-0 z-[61] rounded-t-lg border-t border-amber bg-ink p-5 font-mono text-amber sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[460px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border">
            <Dialog.Title className="font-forge text-xl font-bold">{t('vote.dialogTitle', { label: target?.option.label ?? '' })}</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-amber-dim">{target?.proposal.title}</Dialog.Description>
            {keysInGame ? (
              <>
                <label className="mt-4 block text-[10px] tracking-[0.2em] text-amber-dim" htmlFor="vote-lock">
                  {t('vote.lockLabel')}
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    id="vote-lock"
                    inputMode="decimal"
                    value={lock}
                    onChange={(e) => setLock(decimalInputChars(e.target.value))}
                    className="w-full rounded-sm border border-line bg-panel px-2 py-1.5 tabular-nums text-amber outline-none focus:border-amber"
                  />
                  <span className="text-xs text-amber-dim">{t('vote.keysUnit')}</span>
                </div>
                <div className="mt-2 flex gap-1">
                  {[0, 1, 5, 10].map((n) => (
                    <button key={n} type="button" onPointerDown={() => setLock(String(n))} className="rounded-sm border border-line px-2 py-0.5 text-[10px] text-amber-dim hover:text-amber">
                      {n}
                    </button>
                  ))}
                  {haveKeyUnits != null && (
                    <button type="button" onPointerDown={() => setLock(toInputText(Math.floor(haveKeyUnits / 1_000_000) / 100, currentLang()))} className="rounded-sm border border-line px-2 py-0.5 text-[10px] text-amber-dim hover:text-amber">
                      {t('vote.all')}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p className="mt-4 text-[11px] text-amber-dim">{t('vote.lockClosed')}</p>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-y-1 text-xs tabular-nums">
              <dt className="text-amber-dim">{t('vote.dlForge')}</dt>
              <dd className="text-right">{fmtKeys(forgeKey, currentLang())}</dd>
              <dt className="text-amber-dim">{t('vote.dlLocked')}</dt>
              <dd className="text-right">{fmtKeys(lockKey, currentLang())}</dd>
              <dt className="flex items-center gap-1.5 font-bold">
                {t('vote.dlWeight')} <Info id="vote.weight" />
              </dt>
              <dd className="text-right font-bold">{fmtKeys(weight, currentLang())}</dd>
            </dl>
            <p className="mt-2 text-[10px] text-amber-dim">{t('vote.lockNoteServer')}</p>
            {weight <= 0 && <p className="mt-2 text-[11px] text-ember">{keysInGame ? t('vote.noWeight') : t('vote.noWeightNoKeys')}</p>}
            {tooMuch && <p className="mt-2 text-[11px] text-ember">{t('vote.youHave', { n: fmtKeys(haveKeyUnits ?? 0, currentLang()) })}</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={weight <= 0 || tooMuch || busy} onPointerDown={() => void confirm()} className="pressable flex-1 rounded-md bg-amber px-3 py-2.5 font-bold text-ink disabled:opacity-40">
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
