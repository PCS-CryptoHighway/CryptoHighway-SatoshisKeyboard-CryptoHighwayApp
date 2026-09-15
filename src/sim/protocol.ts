import type { playBoard, strikeField } from './field'

// Messages between the main thread and the simulation worker.

export type SimRequest =
  | ({ kind: 'strikeField' } & Parameters<typeof strikeField>[0])
  | ({ kind: 'playBoard' } & Parameters<typeof playBoard>[0])

export type SimResults = {
  strikeField: ReturnType<typeof strikeField>
  playBoard: ReturnType<typeof playBoard>
}

export type ToWorker =
  | { type: 'init'; worldSeed: string }
  | { type: 'ping'; id: number; sent: number }
  | { type: 'call'; id: number; req: SimRequest }

export type FromWorker =
  | { type: 'ready'; worldSeed: string }
  | { type: 'pong'; id: number; sent: number }
  | { type: 'result'; id: number; result: unknown }
  | { type: 'error'; id: number; message: string }
