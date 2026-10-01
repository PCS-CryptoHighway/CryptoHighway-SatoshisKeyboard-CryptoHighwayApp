import { create } from 'zustand'
import { fetchSourceTrail, fetchSourceTrailLive, type SourceTrailLive } from '../../api/sk'
import { useServer } from '../../store/server'

// KAYNAK IZI (DERSLER KARAR 13): which trace code has its bubble open, and how far (iOS SKIzBalonu, same machine).
//   tap 1  short bubble: the record's `balon.kisa` + "TAP AGAIN: SOURCE TRACE"
//   tap 2  the bubble grows in place: status, source, document, measurement, live re-measure, real-world counterpart
//   tap 3  (or a tap outside the bubble) closes it. One bubble is open at a time.
//
// The register itself is the server's (GET /sk/kaynak-izi, kept by api/sync.ts in store/server.ts). The web keeps no
// copy: a bundled proof would go stale the day the server updates its record and show an old date as new. When the
// register is not here yet, a tap asks for it once more; a failed ask is OFFLINE, never a made-up line.

export type TraceStep = 1 | 2

export type OpenTrace = {
  code: string
  // The tapped code's own id: the same code can stand twice on one screen.
  anchor: string
  // The layer that draws the bubble: 'root' (the page) or 'info' (inside the info sheet, so the sheet stays open).
  scene: string
  // The info sheet the code stands in, if any: the bubble does not offer that same sheet again.
  page: string | null
  step: TraceStep
}

// A live re-measure (records with `canli: true`), asked when the bubble reaches step 2.
export type TraceLive = { state: 'measuring' } | { state: 'done'; result: SourceTrailLive } | { state: 'offline' }

type TraceState = {
  open: OpenTrace | null
  // Our own ask for the register, used only while the sync has none: 'idle' until a tap needs it.
  ask: 'idle' | 'asking' | 'offline'
  live: Record<string, TraceLive>
  tap: (t: Omit<OpenTrace, 'step'>) => void
  close: () => void
}

let asking: Promise<void> | null = null

function askRegister(): void {
  if (useServer.getState().trail || asking) return
  useTrace.setState({ ask: 'asking' })
  asking = fetchSourceTrail().then((r) => {
    asking = null
    if (r.ok) {
      useServer.setState({ trail: Object.fromEntries(r.data.kayitlar.map((k) => [k.kod, k])) })
      useTrace.setState({ ask: 'idle' })
    } else {
      useTrace.setState({ ask: 'offline' })
    }
  })
}

// Measures again at the moment the bubble grows; a closed bubble forgets the result, so the next opening measures
// anew and never shows an old reading as live.
export function measureLive(code: string): void {
  if (useTrace.getState().live[code]) return
  useTrace.setState((s) => ({ live: { ...s.live, [code]: { state: 'measuring' } } }))
  void fetchSourceTrailLive(code).then((r) => {
    // The bubble may have closed (or moved on) while the answer travelled.
    if (useTrace.getState().open?.code !== code || !useTrace.getState().live[code]) return
    useTrace.setState((s) => ({ live: { ...s.live, [code]: r.ok ? { state: 'done', result: r.data } : { state: 'offline' } } }))
  })
}

const forget = (code: string | undefined) => (s: TraceState) => {
  if (!code || !s.live[code]) return {}
  const live = { ...s.live }
  delete live[code]
  return { live }
}

export const useTrace = create<TraceState>()((set, get) => ({
  open: null,
  ask: 'idle',
  live: {},
  tap: (t) => {
    const open = get().open
    if (open && open.anchor === t.anchor) {
      if (open.step === 1) {
        set({ open: { ...open, step: 2 } })
        // The OFFLINE line's promise: if the connection came back, the second tap brings the trace.
        askRegister()
      } else {
        get().close()
      }
      return
    }
    set(forget(open?.code))
    set({ open: { ...t, step: 1 } })
    askRegister()
  },
  close: () => {
    set(forget(get().open?.code))
    set({ open: null })
  },
}))

// What the bubble can say about the register right now.
export function registerState(trail: unknown, ask: TraceState['ask']): 'ready' | 'connecting' | 'offline' {
  if (trail) return 'ready'
  return ask === 'offline' ? 'offline' : 'connecting'
}
