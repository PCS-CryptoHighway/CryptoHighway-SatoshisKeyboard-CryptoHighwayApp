import type { ReactNode } from 'react'
import { Info } from '../../components/info/Info'
import { fmtAmount, fmtKeys, fmtPercent, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { i18n, useTranslation } from '../../i18n'
import { orsEngelKey } from './orsEngel'
import { globalLevel } from '@ch/sk-core/rules/forge'
import { fmtLeverage, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { centsToUsd, type ForgeItems, type ForgePreview, type SkKeyboard, type SkWallet } from '../../api/ekonomi'
import type { Answer } from '../../store/sunucu/ekonomi'
import { ServerLine } from './ServerLine'
import { useForgeSelection } from './forgeSelection'
import { currentLang } from '../../i18n/lang'

function Line({ label, value, have, ok = true, info }: { label: string; value: ReactNode; have?: string; ok?: boolean; info?: ReactNode }) {
  const { t } = useTranslation('forge')
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
      <span className="flex items-center gap-1.5 text-amber-dim">
        {label} {info}
      </span>
      <span className={`text-right tabular-nums ${ok ? 'text-amber' : 'text-ember'}`}>
        {value}
        {have && <span className="block text-[10px] text-amber-faint">{t('recipe.have', { amount: have })}</span>}
      </span>
    </div>
  )
}

// The server's blocker line in the interface language (engel.rules gives both); without it, the Server catalog line for
// the code (KARAR 83), never the bare code.
export function blockerLine(p: ForgePreview, lang: string): string | null {
  if (!p.blockerText) return p.blocker == null ? null : String(i18n.t(orsEngelKey(p.blocker), { lng: lang }))
  return lang.startsWith('tr') ? p.blockerText.tr : p.blockerText.en
}

// What a failed strike costs, in the server's words (engel.rules KAYIP_BEYANI) when it sends them.
export function failLine(p: ForgePreview, lang: string, fallback: string): string {
  if (!p.failNote) return fallback
  return lang.startsWith('tr') ? p.failNote.tr : p.failNote.en
}

// What the next strike costs and how likely it is, as the server previews it (GET /sk/forge/preview).
export function Recipe({ item, kind, preview, items, wallet }: { item: SkKeyboard | null; kind: 'master' | 'keyboard'; preview: Answer<ForgePreview> | undefined; items: ForgeItems; wallet: SkWallet | null }) {
  const { t, i18n } = useTranslation('forge')
  const boost = useForgeSelection((s) => s.boost)
  const setBoost = useForgeSelection((s) => s.setBoost)
  const material = useForgeSelection((s) => s.material)
  const setMaterial = useForgeSelection((s) => s.setMaterial)
  const master = items.masters[0] ?? null

  if (!item) return <section className="rounded-lg border border-line bg-panel p-3 text-xs text-amber-dim">{t('recipe.pick')}</section>
  if (!preview?.data) return <ServerLine failure={preview === undefined ? undefined : preview.failure} className="text-xs" />

  const pre = preview.data
  const step = pre.step
  const problem = blockerLine(pre, i18n.language)
  if (step.type === 'max' || !step.from || !step.to) {
    return <section className="rounded-lg border border-line bg-panel p-3 text-xs text-amber-dim">{problem ?? t('anvil.next.max')}</section>
  }

  const balances = wallet?.balances ?? null
  const usd = centsToUsd(pre.cost.usd)
  const chance = pre.chanceBps

  return (
    <section className="flex flex-col rounded-lg border border-line bg-panel p-3 text-xs">
      <h2 className="mb-1 flex items-center justify-between font-forge text-sm font-bold tracking-[0.12em] text-amber">
        <span>{t('recipe.title')}</span>
        <Info id="forge.recipe" />
      </h2>
      <p className="mb-2 text-[11px] text-amber-dim">
        {step.type === 'level'
          ? t(kind === 'master' ? 'recipe.levelMaster' : 'recipe.level', {
              from: step.from.plus,
              to: step.to.plus,
              fromLeverage: fmtLeverage(leverageOf(step.from.tier, step.from.plus), currentLang()),
              toLeverage: fmtLeverage(leverageOf(step.to.tier, step.to.plus), currentLang()),
            })
          : t('recipe.transform', { from: tierName(step.from.tier), to: tierName(step.to.tier) })}
      </p>

      <Line label={t('recipe.gold')} value={fmtAmount(pre.cost.gold, currentLang())} have={balances ? fmtAmount(balances.gold, currentLang(), 1) : undefined} ok={!balances || balances.gold >= pre.cost.gold} />
      <Line label={t('recipe.usd')} value={fmtUsd(usd, currentLang())} have={balances ? fmtUsd(centsToUsd(balances.usdCents), currentLang()) : undefined} ok={!balances || balances.usdCents >= pre.cost.usd} />
      <Line
        label={t('recipe.keys')}
        value={pre.cost.keys > 0 ? fmtKeys(pre.cost.keys, currentLang()) : t('recipe.keysZero')}
        have={pre.cost.keys > 0 && balances?.keyUnits != null ? fmtKeys(balances.keyUnits, currentLang()) : undefined}
        ok={pre.cost.keys === 0 || (balances?.keyUnits != null && balances.keyUnits >= pre.cost.keys)}
        info={<Info id="forge.keys" />}
      />

      {/* S2-k: every strike needs an identical item or a Copy Scroll; the server lists the identical copies. */}
      <div className="mt-2 rounded-md border border-line p-2">
        <div className="mb-1 flex items-center justify-between text-amber-dim">
          {t('recipe.material')} <Info id="forge.copy" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            aria-pressed={kind === 'master' || material === 'copy'}
            onPointerDown={() => setMaterial('copy')}
            className={`rounded-sm border px-2 py-1 ${kind === 'master' || material === 'copy' ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
          >
            {t('scroll.copy', { n: items.scrolls.copy })}
          </button>
          {kind === 'keyboard' &&
            (pre.copies ?? []).map((c) => (
              <button
                key={c.id}
                type="button"
                data-material={c.id}
                aria-pressed={material === c.id}
                onPointerDown={() => setMaterial(c.id)}
                className={`rounded-sm border px-2 py-1 text-left ${material === c.id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
              >
                {t('recipe.copyItem', { tier: tierName(c.tier), plus: c.plus, serial: c.serial })}
                {(c.equipped || c.openPosition) && (
                  <span className="block text-[10px] text-amber-faint">{c.openPosition ? t('recipe.copyOpenPosition') : t('recipe.copyEquipped')}</span>
                )}
              </button>
            ))}
        </div>
        {kind === 'keyboard' && pre.copies != null && pre.copies.length === 0 && <p className="mt-1 text-[10px] text-amber-faint">{t('recipe.noCopies')}</p>}
      </div>

      <div className="mt-2 flex items-center justify-between rounded-md border border-line p-2">
        <span className="flex items-center gap-1.5 text-amber-dim">
          {t('scroll.boost', { n: items.scrolls.boost })} <Info id="forge.boost" />
        </span>
        {items.scrolls.boost > 0 && (
          <button
            type="button"
            role="switch"
            aria-checked={boost}
            onPointerDown={() => {
              setBoost(!boost)
              play('click', { gain: 0.4 })
            }}
            className={`relative h-5 w-10 rounded-full border transition-colors ${boost ? 'border-amber bg-amber/30' : 'border-line bg-ink'}`}
          >
            <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-amber transition-transform ${boost ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </button>
        )}
      </div>

      <div className="mt-3 flex items-end justify-between">
        <span className="flex items-center gap-1.5 text-amber-dim">
          {t('recipe.chance')} <Info id="forge.chance" />
        </span>
        <span className={`font-forge text-2xl font-bold ${chance >= 10_000 ? 'text-data' : 'text-amber'}`}>{fmtPercent(chance / 100, currentLang(), chance % 100 ? { min: 1, max: 1 } : { min: 0, max: 0 })}</span>
      </div>
      <p className="mt-1 text-[10px] text-amber-faint">{failLine(pre, i18n.language, t('recipe.failNote'))}</p>

      {kind === 'keyboard' && master && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-dim">
          {t('recipe.masterCap', { tier: tierName(master.tier), plus: master.plus, level: globalLevel(master) })} <Info id="forge.master" />
        </p>
      )}
      {problem && <p className="mt-2 rounded-sm border border-ember/60 bg-ember/10 px-2 py-1.5 text-[11px] text-ember">{problem}</p>}
    </section>
  )
}
