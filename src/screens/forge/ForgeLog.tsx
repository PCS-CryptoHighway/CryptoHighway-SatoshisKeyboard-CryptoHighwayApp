import { Info } from '../../components/info/Info'
import { fmtAmount, fmtInt, fmtKeys } from '@ch/sk-core/core/format'
import { useTranslation } from '../../i18n'
import { tierName } from '@ch/sk-core/rules/keyboard'
import type { ForgeLogEntry } from '../../api/ekonomi'
import type { Answer } from '../../store/sunucu/ekonomi'
import { ServerLine } from './ServerLine'
import { currentLang } from '../../i18n/lang'

// The server's Quantum Reforge record (GET /sk/forge/log), newest first.
export function ForgeLog({ log }: { log: Answer<ForgeLogEntry[]> | undefined }) {
  const { t } = useTranslation('forge')
  const rows = log?.data ?? null
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px]">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('log.title')}</span>
        <Info id="forge.dice" />
      </h2>
      {!rows ? (
        <ServerLine failure={log === undefined ? undefined : log.failure} className="border-0 bg-transparent p-0 text-[11px]" />
      ) : rows.length === 0 ? (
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
              {rows.slice(0, 8).map((e) => (
                <tr key={e.id} className="border-t border-line">
                  <td className="py-1.5">{e.kind === 'MASTER' ? t('log.kind.master') : t('log.kind.keyboard')}</td>
                  <td className="py-1.5">
                    {e.fromTier === e.toTier
                      ? t('log.step.level', { tier: tierName(e.fromTier), from: e.fromPlus, to: e.toPlus })
                      : t('log.step.transform', { from: tierName(e.fromTier), to: tierName(e.toTier) })}
                    {e.boost && <span className="text-data"> {t('log.boost')}</span>}
                  </td>
                  <td className="py-1.5 text-right">{t('log.odds', { chance: fmtInt(e.chanceBps / 100, currentLang()), roll: e.roll.bps })}</td>
                  <td className="py-1.5 text-right">
                    {e.cost.keys > 0 ? t('log.cost.goldKeys', { gold: fmtAmount(e.cost.gold, currentLang()), keys: fmtKeys(e.cost.keys, currentLang(), 3) }) : t('log.cost.gold', { gold: fmtAmount(e.cost.gold, currentLang()) })}
                  </td>
                  <td className={`py-1.5 text-right font-bold ${e.success ? 'text-data' : 'text-amber-dim'}`}>{e.success ? t('log.result.success') : t('log.result.fail')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
