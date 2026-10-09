import type { ReactNode } from 'react'
import { Info } from '../../components/info/Info'
import { KeyboardIcon } from '../../components/keyboard/KeyboardIcon'
import { MasterArt } from '../../components/keyboard/MasterArt'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { globalLevel } from '@ch/sk-core/rules/forge'
import { fmtLeverage, tierName } from '@ch/sk-core/rules/keyboard'
import type { ForgeItems, SkKeyboard } from '../../api/ekonomi'
import { useForgeSelection } from './forgeSelection'
import { currentLang } from '../../i18n/lang'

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

// Why the server will not take this keyboard into the Quantum Reforge, or null when it can be picked.
export function keyboardNote(k: SkKeyboard, t: (key: string, o?: Record<string, unknown>) => string): string | null {
  if (k.lost) return t('picker.keyboard.lost', { n: k.lostToKeeperNo ?? '?' })
  if (k.trialEndsAt != null && k.status === 'EMBER') return t('picker.keyboard.trialEnded')
  if (k.trialEndsAt != null) return t('picker.keyboard.trial')
  return null
}

// The player's Masters and keyboards, as the game server lists them.
export function ItemPicker({ items }: { items: ForgeItems }) {
  const { t } = useTranslation('forge')
  const kind = useForgeSelection((s) => s.kind)
  const id = useForgeSelection((s) => s.id)
  const select = useForgeSelection((s) => s.select)

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-panel p-3">
      <div>
        <h2 className="mb-1.5 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
          <span>{t('picker.master.title')}</span>
          <Info id="forge.master" />
        </h2>
        {items.masters.length === 0 && <p className="text-xs text-amber-dim">{t('picker.master.none')}</p>}
        {items.masters.map((m) => (
          <Row
            key={m.id}
            active={kind === 'master' && id === m.id}
            onPick={() => select('master', m.id)}
            icon={
              <span className="block w-7">
                <MasterArt tier={m.tier} />
              </span>
            }
            title={t('picker.master.name')}
            sub={t('picker.master.sub', { tier: tierName(m.tier), plus: m.plus, level: globalLevel(m) })}
            badge={t('picker.badge.inGame')}
          />
        ))}
      </div>
      <div>
        {/* ⓘ forge.nft: the list is the game server's rows; ⓘ forge.trial joins it when a trial keyboard is listed. */}
        <h2 className="mb-1.5 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
          <span className="flex items-center gap-1.5">
            {t('ors:secici.klavyeler')} <Info id="forge.nft" />
          </span>
          {items.keyboards.some((k) => k.trialEndsAt != null) && (
            <span className="flex items-center gap-1.5">
              {t('picker.badge.trial')} <Info id="forge.trial" />
            </span>
          )}
        </h2>
        <div className="flex flex-col gap-1.5">
          {items.keyboards.length === 0 && <p className="text-xs text-amber-dim">{t('ors:secici.klavyeyok')}</p>}
          {items.keyboards.map((k) => {
            const note = keyboardNote(k, t)
            return (
              <Row
                key={k.id}
                active={kind === 'keyboard' && id === k.id}
                disabled={note != null}
                onPick={() => select('keyboard', k.id)}
                icon={<KeyboardIcon tier={k.tier} size={36} />}
                title={t('picker.keyboard.name', { tier: tierName(k.tier), plus: k.plus })}
                sub={note ?? t('picker.keyboard.sub', { leverage: fmtLeverage(k.leverage, currentLang()), level: globalLevel(k) })}
                badge={k.trialEndsAt != null ? t('picker.badge.trial') : t('picker.badge.inGame')}
              />
            )
          })}
        </div>
      </div>
    </section>
  )
}
