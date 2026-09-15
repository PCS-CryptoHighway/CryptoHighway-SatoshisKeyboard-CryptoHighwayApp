import type { FromWorker, ToWorker } from './protocol'

let worker: Worker | null = null
let ready = false
let rttMs = Number.NaN
let nextId = 1

function send(msg: ToWorker) {
  worker?.postMessage(msg)
}

// Starts the simulation worker once and pings it every second to measure the round trip.
export function startSimWorker(worldSeed: string) {
  if (worker || typeof Worker === 'undefined') return
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'sk-sim' })
  worker.addEventListener('message', (event: MessageEvent<FromWorker>) => {
    const msg = event.data
    if (msg.type === 'ready') ready = true
    else if (msg.type === 'pong') rttMs = performance.now() - msg.sent
  })
  send({ type: 'init', worldSeed })
  window.setInterval(() => send({ type: 'ping', id: nextId++, sent: performance.now() }), 1000)
}

export function simWorkerStatus() {
  return { ready, rttMs }
}
