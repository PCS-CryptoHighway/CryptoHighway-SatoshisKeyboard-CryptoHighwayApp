import { Dialog } from 'radix-ui'
import { Info } from '../../components/info/Info'

const POINTS = [
  { title: 'KEYS come from here, and only here.', body: 'Three daily lanes pay 625 KEYS each: trade PnL average and account % to their top 100 players, team to the top 100 teams.', info: 'craft.lanes' },
  { title: 'A Craft battery costs gold and H2O.', body: 'Leverage × 1 gold + leverage × 1 H2O, plus the network fee in H2O. The battery’s H2O goes back to the treasury in one on-chain transaction.', info: 'craft.battery' },
  { title: 'You never need SOL.', body: 'Kora pays the Solana fee and takes the same value in H2O. Every confirmation shows it on its own line.', info: 'craft.fee' },
  { title: 'Trial keyboards stay in Play.', body: 'The forge cost is what keeps fake accounts out of the KEYS lanes.', info: 'craft.trial' },
  { title: 'Quiet by design.', body: 'Hide your live positions and turn off copying. Winners’ trade records open to everyone after each cutoff.', info: 'craft.privacy' },
] as const

// Shown once, the first time the player moves into Craft.
export function CraftIntro({ open, onClose }: { open: boolean; onClose: () => void }) {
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
          <p className="text-[10px] tracking-[0.4em] text-amber-dim">CRAFT</p>
          <Dialog.Title className="mt-1 font-forge text-2xl font-bold">Where KEYS are earned</Dialog.Title>
          <Dialog.Description className="mt-1 text-xs text-amber-dim">Serious, quiet, competitive. Read this once.</Dialog.Description>
          <ul className="mt-4 space-y-3">
            {POINTS.map((p) => (
              <li key={p.title} className="border-l-2 border-amber-faint pl-3">
                <p className="flex items-center gap-2 text-sm font-bold">
                  {p.title} <Info id={p.info} />
                </p>
                <p className="mt-0.5 text-xs text-amber/80">{p.body}</p>
              </li>
            ))}
          </ul>
          <button type="button" onPointerDown={onClose} className="pressable mt-5 w-full rounded-md bg-amber px-4 py-2.5 font-bold text-ink">
            Enter Craft
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
