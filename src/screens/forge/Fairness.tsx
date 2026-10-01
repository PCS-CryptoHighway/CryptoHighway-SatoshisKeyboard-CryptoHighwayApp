import { useState } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { play } from '../../fx/audio'
import { t as tGlobal, useTranslation } from '../../i18n'
import type { ForgeItems, ForgeLogEntry } from '../../api/ekonomi'
import { changeClientSeed, checkRevealedRolls, rollsOf, useForgeSeeds, usePackOpenings, validClientSeed, type RollCheck } from '../../store/sunucu/ekonomi'

// The committed seed hash, the player's own seed (changing it reveals the open seed) and the recompute check.
export function Fairness({ items, log }: { items: ForgeItems; log: ForgeLogEntry[] | null }) {
  const { t } = useTranslation('forge')
  const seeds = useForgeSeeds()
  const openings = usePackOpenings()
  const [seedDraft, setSeedDraft] = useState<string | null>(null)
  const [report, setReport] = useState<RollCheck | null>(null)
  const revealed = seeds?.data?.revealed ?? []

  const verify = () => {
    const r = checkRevealedRolls(rollsOf(log, openings?.data ?? null), revealed)
    setReport(r)
    play(r.checked === r.valid ? 'tick' : 'hiss', { gain: 0.5 })
  }

  const commitSeed = async (draft: string) => {
    if (draft.trim().toLowerCase() === items.clientSeed) return
    if (!validClientSeed(draft)) {
      pushToast({ tone: 'risk', title: t('fairness.seedRule') })
      return
    }
    const r = await changeClientSeed(draft)
    if (!r.ok) pushToast({ tone: 'risk', title: r.reason === 'offline' ? tGlobal('account:server.offline') : tGlobal('account:server.refused', { code: r.code ?? r.reason }) })
    else setReport(null)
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
          <dd className="break-all text-data">{items.seed.hash}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-amber-dim">{t('fairness.seed')}</dt>
          <dd className="flex items-center gap-1">
            <input
              value={seedDraft ?? items.clientSeed}
              onChange={(e) => setSeedDraft(e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 64))}
              onBlur={() => {
                if (seedDraft != null) void commitSeed(seedDraft)
                setSeedDraft(null)
              }}
              aria-label={t('fairness.seed')}
              className="w-36 rounded-sm border border-line bg-ink px-1.5 py-0.5 text-amber focus:border-amber-dim focus:outline-none"
            />
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('fairness.nonce')}</dt>
          <dd className="tabular-nums">{items.seed.nonceCount}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('fairness.revealed')}</dt>
          <dd className="tabular-nums">{seeds?.data ? t('fairness.rotatesServer', { n: revealed.length, every: items.seed.rotateAt }) : '—'}</dd>
        </div>
      </dl>
      {revealed[0] && (
        <p className="mt-2 break-all text-amber-dim">
          {t('fairness.lastRevealed')} <span className="text-amber">{revealed[0].serverSeed}</span>
        </p>
      )}
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onPointerDown={verify} className="rounded-sm border border-line px-2 py-1 text-amber hover:border-amber-dim">
          {t('fairness.recompute')}
        </button>
        {report && (
          <span className={report.checked === report.valid ? 'text-data' : 'text-ember'}>
            {report.checked === 0 ? t('fairness.noRolls') : t('fairness.match', { valid: report.valid, checked: report.checked })}
          </span>
        )}
      </div>
    </section>
  )
}
