import type { ToWorker } from './protocol'
import { createWorkerCore } from './worker-core'

// Bots, order books and leaderboards run here so the main thread stays free for input.
const core = createWorkerCore()

self.addEventListener('message', (event: MessageEvent<ToWorker>) => {
  for (const out of core.handle(event.data)) self.postMessage(out)
})
