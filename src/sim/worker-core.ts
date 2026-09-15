import type { FromWorker, ToWorker } from './protocol'

// Pure message handler, so the worker protocol is testable outside a Worker.
export function createWorkerCore() {
  let worldSeed = ''

  return {
    handle(msg: ToWorker): FromWorker[] {
      switch (msg.type) {
        case 'init':
          worldSeed = msg.worldSeed
          return [{ type: 'ready', worldSeed }]
        case 'ping':
          return [{ type: 'pong', id: msg.id, sent: msg.sent }]
      }
    },
  }
}
