import { Dialog } from 'radix-ui'
import { Info } from '../../components/info/Info'
import { useTranslation } from '../../i18n'

// Text keys: `terminalScreen:intro.<key>.title` / `.body`.
const POINTS = [
  { key: 'lanes', info: 'craft.lanes' },
  { key: 'battery', info: 'craft.battery' },
  { key: 'fee', info: 'craft.fee' },
  { key: 'trial', info: 'craft.trial' },
  { key: 'privacy', info: 'craft.privacy' },
] as const

// Shown once, the first time the player moves into Craft.
export function CraftIntro({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('terminalScreen')
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[67] bg-black/85" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[68] max-h-[90vh] overflow-y-auto border-t border-amber-faint bg-ink p-5 font-mono text-amber sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[520px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border">
          <p className="text-[10px] tracking-[0.4em] text-amber-dim">{t('intro.eyebrow')}</p>
          <Dialog.Title className="mt-1 font-forge text-2xl font-bold">{t('intro.title')}</Dialog.Title>
          <Dialog.Description className="mt-1 text-xs text-amber-dim">{t('intro.subtitle')}</Dialog.Description>
          <ul className="mt-4 space-y-3">
            {POINTS.map((p) => (
              <li key={p.key} className="border-l-2 border-amber-faint pl-3">
                <p className="flex items-center gap-2 text-sm font-bold">
                  {t(`intro.${p.key}.title`)} <Info id={p.info} />
                </p>
                <p className="mt-0.5 text-xs text-amber/80">{t(`intro.${p.key}.body`)}</p>
              </li>
            ))}
          </ul>
          <button type="button" onPointerDown={onClose} className="pressable mt-5 w-full rounded-md bg-amber px-4 py-2.5 font-bold text-ink">
            {t('intro.enter')}
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
