import { useEffect, useState } from 'react'

// TRAIN · the event toast (iOS SKTrainToast · R3 I3 · KARAR 143, pilot `.toast` P04-T013:38, :557-565): panel ground, a
// 1 px GOLD edge, corner 8, inside 10/12, no shadow; the text is the server's event sentence (the caller gives it — the
// toast writes no word); it closes by itself after 4.5 s (iOS SKBolgeSunum.toastSuresi, the pilot's 4500 ms, the same
// length as the app's toastStore). A new id restarts the clock (the same sentence shows again for a second event). The
// toast is SILENT: the event's sound plays at the caller's one sound point. One per surface, over the pattern's view.
export const TRAIN_TOAST_MS = 4_500
export type TrainToastContent = { id: string; text: string }

export function TrainToast({ content, onDone }: { content: TrainToastContent | null; onDone: (id: string) => void }) {
  const [shown, setShown] = useState<string | null>(null)
  useEffect(() => {
    if (!content) return
    setShown(content.id)
    const t = setTimeout(() => (setShown(null), onDone(content.id)), TRAIN_TOAST_MS)
    return () => clearTimeout(t)
  }, [content?.id])
  if (!content) return null
  return (
    <div className="pointer-events-none px-3" aria-live="polite">
      <p
        key={content.id}
        className={`rounded-lg border border-gold bg-panel px-3 py-2.5 text-xs text-fg transition-opacity motion-reduce:transition-none ${shown === content.id ? 'opacity-100' : 'opacity-0'}`}
      >
        {content.text}
      </p>
    </div>
  )
}
