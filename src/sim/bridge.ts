import type { FromWorker, SimRequest, SimResults, ToWorker } from '@ch/sk-core/rules/protocol'
import { runSim } from '@ch/sk-core/rules/run'

let worker: Worker | null = null
let ready = false
let rttMs = Number.NaN
let nextId = 1
const pending = new Map<number, { resolve: (value: unknown) => void; reject: (err: Error) => void }>()

function send(msg: ToWorker) {
  worker?.postMessage(msg)
}

// Starts the simulation worker once and pings it every second to measure the round trip.
export function startSimWorker(worldSeed: string) {
  if (worker || typeof Worker === 'undefined') return
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'sk-sim' })
  } catch {
    worker = null
    return
  }
  worker.addEventListener('message', (event: MessageEvent<FromWorker>) => {
    const msg = event.data
    if (msg.type === 'ready') ready = true
    else if (msg.type === 'pong') rttMs = performance.now() - msg.sent
    else if (msg.type === 'result' || msg.type === 'error') {
      const call = pending.get(msg.id)
      if (!call) return
      pending.delete(msg.id)
      if (msg.type === 'result') call.resolve(msg.result)
      else call.reject(new Error(msg.message))
    }
  })
  send({ type: 'init', worldSeed })
  window.setInterval(() => send({ type: 'ping', id: nextId++, sent: performance.now() }), 1000)
}

// Runs a simulation off the main thread. Falls back to the main thread if the worker is unavailable.
export function callSim<K extends SimRequest['kind']>(kind: K, args: Omit<Extract<SimRequest, { kind: K }>, 'kind'>): Promise<SimResults[K]> {
  const req = { ...args, kind } as unknown as SimRequest
  if (!worker) return Promise.resolve(runSim(req) as SimResults[K])
  const id = nextId++
  return new Promise<SimResults[K]>((resolve, reject) => {
    pending.set(id, { resolve: (value) => resolve(value as SimResults[K]), reject })
    send({ type: 'call', id, req })
  })
}

export function simWorkerStatus() {
  return { ready, rttMs }
}
