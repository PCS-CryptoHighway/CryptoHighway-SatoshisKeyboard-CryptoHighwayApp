import { Info } from '../../components/info/Info'
import { fmtAmount, fmtKeys } from '../../core/format'
import { tierName } from '../../sim/keyboard'
import { useGame } from '../../store/store'

export function ForgeLog() {
  const log = useGame((s) => s.forgeLog)
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-[11px]">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>FORGE RECORD</span>
        <Info id="forge.dice" />
      </h2>
      {log.length === 0 ? (
        <p className="text-amber-dim">Every strike is recorded here with its odds, roll and costs.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left tabular-nums">
            <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
              <tr>
                <th className="py-1 font-normal">ITEM</th>
                <th className="py-1 font-normal">STEP</th>
                <th className="py-1 text-right font-normal">ODDS · ROLL</th>
                <th className="py-1 text-right font-normal">COST</th>
                <th className="py-1 text-right font-normal">RESULT</th>
              </tr>
            </thead>
            <tbody>
              {log.slice(0, 8).map((e) => (
                <tr key={`${e.at}-${e.nonce}`} className="border-t border-line">
                  <td className="py-1.5">{e.kind === 'master' ? 'Master' : 'Keyboard'}</td>
                  <td className="py-1.5">
                    {e.step === 'level' ? `${tierName(e.from.tier)} +${e.from.plus} → +${e.to.plus}` : `${tierName(e.from.tier)} → ${tierName(e.to.tier)}`}
                    {e.boost && <span className="text-data"> · boost</span>}
                  </td>
                  <td className="py-1.5 text-right">
                    {(e.chanceBps / 100).toFixed(0)}% · {e.rollBps}
                  </td>
                  <td className="py-1.5 text-right">
                    {fmtAmount(e.cost.gold)} gold{e.cost.key > 0 ? ` · ${fmtKeys(e.cost.key, 3)}` : ''}
                  </td>
                  <td className={`py-1.5 text-right font-bold ${e.outcome === 'success' ? 'text-data' : 'text-amber-dim'}`}>
                    {e.outcome === 'success' ? 'forged' : 'item intact'}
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
