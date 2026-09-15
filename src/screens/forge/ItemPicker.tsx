import type { ReactNode } from 'react'
import { Info } from '../../components/info/Info'
import { KeyboardIcon } from '../../components/keyboard/KeyboardIcon'
import { MasterArt } from '../../components/keyboard/MasterArt'
import { play } from '../../fx/audio'
import { globalLevel } from '../../sim/forge'
import { fmtLeverage, leverageOf, tierName } from '../../sim/keyboard'
import { useGame } from '../../store/store'
import { useForgeSelection } from './forgeSelection'

function Row({ active, disabled = false, onPick, icon, title, sub, badge }: { active: boolean; disabled?: boolean; onPick: () => void; icon: ReactNode; title: string; sub: string; badge: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={() => {
        if (disabled) return
        play('click', { gain: 0.4 })
        onPick()
      }}
      className={`flex w-full items-center gap-3 rounded-md border px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? 'border-amber bg-amber/10' : 'border-line hover:border-amber-dim'
      }`}
    >
      <span className="flex w-10 shrink-0 justify-center">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-amber">{title}</span>
        <span className="block truncate text-[10px] text-amber-dim">{sub}</span>
      </span>
      <span className="shrink-0 rounded-sm border border-line px-1 text-[9px] tracking-wider text-amber-dim">{badge}</span>
    </button>
  )
}

export function ItemPicker() {
  const keyboards = useGame((s) => s.keyboards)
  const masters = useGame((s) => s.masters)
  const kind = useForgeSelection((s) => s.kind)
  const id = useForgeSelection((s) => s.id)
  const select = useForgeSelection((s) => s.select)

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-panel p-3">
      <div>
        <h2 className="mb-1.5 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
          <span>QUANTUM REFORGE MASTER</span>
          <Info id="forge.master" />
        </h2>
        {masters.length === 0 && <p className="text-xs text-amber-dim">Connect a wallet to get your Master.</p>}
        {masters.map((m) => (
          <Row
            key={m.id}
            active={kind === 'master' && id === m.id}
            onPick={() => select('master', m.id)}
            icon={
              <span className="block w-7">
                <MasterArt tier={m.tier} />
              </span>
            }
            title="Quantum Reforge Master"
            sub={`${tierName(m.tier)} +${m.plus} · level ${globalLevel(m)}`}
            badge={m.nft ? 'CORE NFT' : 'IN-GAME'}
          />
        ))}
      </div>
      <div>
        <h2 className="mb-1.5 text-[10px] tracking-[0.22em] text-amber-dim">KEYBOARDS</h2>
        <div className="flex flex-col gap-1.5">
          {keyboards.length === 0 && <p className="text-xs text-amber-dim">No keyboards yet.</p>}
          {keyboards.map((k) => (
            <Row
              key={k.id}
              active={kind === 'keyboard' && id === k.id}
              disabled={k.trialEndsAt != null}
              onPick={() => select('keyboard', k.id)}
              icon={<KeyboardIcon tier={k.tier} size={36} />}
              title={`${tierName(k.tier)} +${k.plus}`}
              sub={k.trialEndsAt != null ? 'Trial · can’t be forged' : `${fmtLeverage(leverageOf(k.tier, k.plus))} · level ${globalLevel(k)}`}
              badge={k.trialEndsAt != null ? 'TRIAL' : k.nft ? 'CORE NFT' : 'IN-GAME'}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
