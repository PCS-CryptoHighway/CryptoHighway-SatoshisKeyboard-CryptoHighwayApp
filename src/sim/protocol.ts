// Messages between the main thread and the simulation worker.

export type ToWorker = { type: 'init'; worldSeed: string } | { type: 'ping'; id: number; sent: number }

export type FromWorker = { type: 'ready'; worldSeed: string } | { type: 'pong'; id: number; sent: number }
