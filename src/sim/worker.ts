import type { ToWorker } from '@ch/sk-core/rules/protocol'
import { createWorkerCore } from '@ch/sk-core/rules/worker-core'

// Bots, order books and leaderboards run here so the main thread stays free for input.
const core = createWorkerCore()

self.addEventListener('message', (event: MessageEvent<ToWorker>) => {
  for (const out of core.handle(event.data)) self.postMessage(out)
})
