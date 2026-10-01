import { Info } from '../../components/info/Info'
import { fmtAmount, fmtKeys } from '@ch/sk-core/core/format'
import { useTranslation } from '../../i18n'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { useGame } from '../../store/store'

export function ForgeLog() {
  const { t } = useTranslation('forge')
  const log = useGame((s) => s.forgeLog)
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px]">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('log.title')}</span>
        <Info id="forge.dice" />
      </h2>
      {log.length === 0 ? (
        <p className="text-amber-dim">{t('log.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left tabular-nums">
            <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
              <tr>
                <th className="py-1 font-normal">{t('log.col.item')}</th>
                <th className="py-1 font-normal">{t('log.col.step')}</th>
                <th className="py-1 text-right font-normal">{t('log.col.odds')}</th>
                <th className="py-1 text-right font-normal">{t('log.col.cost')}</th>
                <th className="py-1 text-right font-normal">{t('log.col.result')}</th>
              </tr>
            </thead>
            <tbody>
              {log.slice(0, 8).map((e) => (
                <tr key={`${e.at}-${e.nonce}`} className="border-t border-line">
                  <td className="py-1.5">{e.kind === 'master' ? t('log.kind.master') : t('log.kind.keyboard')}</td>
                  <td className="py-1.5">
                    {e.step === 'level'
                      ? t('log.step.level', { tier: tierName(e.from.tier), from: e.from.plus, to: e.to.plus })
                      : t('log.step.transform', { from: tierName(e.from.tier), to: tierName(e.to.tier) })}
                    {e.boost && <span className="text-data"> {t('log.boost')}</span>}
                  </td>
                  <td className="py-1.5 text-right">
                    {t('log.odds', { chance: (e.chanceBps / 100).toFixed(0), roll: e.rollBps })}
                  </td>
                  <td className="py-1.5 text-right">
                    {e.cost.key > 0 ? t('log.cost.goldKeys', { gold: fmtAmount(e.cost.gold), keys: fmtKeys(e.cost.key, 3) }) : t('log.cost.gold', { gold: fmtAmount(e.cost.gold) })}
                  </td>
                  <td className={`py-1.5 text-right font-bold ${e.outcome === 'success' ? 'text-data' : 'text-amber-dim'}`}>
                    {e.outcome === 'success' ? t('log.result.success') : t('log.result.fail')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
