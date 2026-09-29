// Runs stay on this device until the server route exists (W8). Nothing here is a score the
// server accepted; the screen says so. Key follows the UI-slice persistence rule.

import type { Ledger } from './ledger'
import type { Tier } from './rules'

export type StoredRun = {
  id: string
  seed: string
  startedAt: number
  durationMs: number
  score: number
  merges: number
  drops: number
  highest: Tier
  ledgerOk: boolean
  ledger: Ledger
}

const KEY = 'ch:sk:btcfall:v1'
const MAX_RUNS = 10

type Shape = { runs: StoredRun[] }

function read(): Shape {
  if (typeof localStorage === 'undefined') return { runs: [] }
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { runs: [] }
    const parsed = JSON.parse(raw) as Shape
    return Array.isArray(parsed.runs) ? parsed : { runs: [] }
  } catch {
    return { runs: [] }
  }
}

export function loadRuns(): StoredRun[] {
  return read().runs
}

export function saveRun(run: StoredRun): StoredRun[] {
  const runs = [run, ...read().runs.filter((r) => r.id !== run.id)].slice(0, MAX_RUNS)
  try {
    localStorage.setItem(KEY, JSON.stringify({ runs }))
  } catch {
    // Storage full or blocked: the run still shows for this session.
  }
  return runs
}

export function bestScore(runs: StoredRun[]): number {
  return runs.reduce((m, r) => Math.max(m, r.score), 0)
}
