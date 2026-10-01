import { useState } from 'react'
import { Info } from '../../components/info/Info'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { verifyRoll } from '@ch/sk-core/rules/dice'
import { useGame } from '../../store/store'

// Shows the committed seed hash, lets the player set their own seed, and recomputes revealed rolls.
export function Fairness() {
  const { t } = useTranslation('forge')
  const dice = useGame((s) => s.dice)
  const forgeLog = useGame((s) => s.forgeLog)
  const packOpenings = useGame((s) => s.packOpenings)
  const [seedDraft, setSeedDraft] = useState<string | null>(null)
  const [report, setReport] = useState<{ checked: number; valid: number; forced: number } | null>(null)

  const verify = () => {
    const seeds = new Map(dice.revealed.map((r) => [r.hash, r.serverSeed]))
    let checked = 0
    let valid = 0
    let forced = 0
    const rolls = [
      ...forgeLog.map((e) => ({ hash: e.hash, clientSeed: e.clientSeed, nonce: e.nonce, bps: e.rollBps, forced: false })),
      ...packOpenings.map((o) => ({ hash: o.hash, clientSeed: o.clientSeed, nonce: o.nonce, bps: o.rollBps, forced: o.forced })),
    ]
    for (const r of rolls) {
      const serverSeed = seeds.get(r.hash)
      if (!serverSeed) continue
      if (r.forced) {
        forced++
        continue
      }
      checked++
      if (verifyRoll({ serverSeed, hash: r.hash, clientSeed: r.clientSeed, nonce: r.nonce, bps: r.bps })) valid++
    }
    setReport({ checked, valid, forced })
    play(checked === valid ? 'tick' : 'hiss', { gain: 0.5 })
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px]">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('fairness.title')}</span>
        <Info id="forge.dice" />
      </h2>
      <dl className="space-y-1.5">
        <div>
          <dt className="text-amber-dim">{t('fairness.hash')}</dt>
          <dd className="break-all text-data">{dice.hash}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-amber-dim">{t('fairness.seed')}</dt>
          <dd className="flex items-center gap-1">
            <input
              value={seedDraft ?? dice.clientSeed}
              onChange={(e) => setSeedDraft(e.target.value.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 32))}
              onBlur={() => {
                if (seedDraft != null) useGame.getState().setClientSeed(seedDraft)
                setSeedDraft(null)
              }}
              aria-label={t('fairness.seed')}
              className="w-36 rounded-sm border border-line bg-ink px-1.5 py-0.5 text-amber focus:border-amber-dim focus:outline-none"
            />
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('fairness.nonce')}</dt>
          <dd className="tabular-nums">{dice.nonce}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('fairness.revealed')}</dt>
          <dd className="tabular-nums">{t('fairness.rotates', { n: dice.revealed.length })}</dd>
        </div>
      </dl>
      {dice.revealed[0] && (
        <p className="mt-2 break-all text-amber-dim">
          {t('fairness.lastRevealed')} <span className="text-amber">{dice.revealed[0].serverSeed}</span>
        </p>
      )}
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onPointerDown={verify} className="rounded-sm border border-line px-2 py-1 text-amber hover:border-amber-dim">
          {t('fairness.recompute')}
        </button>
        {report && (
          <span className={report.checked === report.valid ? 'text-data' : 'text-ember'}>
            {report.checked === 0 ? t('fairness.noRolls') : t('fairness.match', { valid: report.valid, checked: report.checked })}
            {report.forced > 0 ? ` ${t('fairness.override', { n: report.forced })}` : ''}
          </span>
        )}
      </div>
    </section>
  )
}
