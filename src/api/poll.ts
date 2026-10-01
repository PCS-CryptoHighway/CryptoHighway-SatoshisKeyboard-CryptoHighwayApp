import type { ApiResult } from './client'
import { getSession, subscribeSession } from './session'

// Asks the server again and again while someone holds the answer: one poll per key however many screens hold it.
// A call that needs a player is not made without a session; it reports 'signed-out' once and waits for one.
// A surface the server has closed (404, its SK_* flag off) is asked again only once a minute.

export const CLOSED_RETRY_MS = 60_000

type Entry = { holders: number; timer: ReturnType<typeof setTimeout> | null; controller: AbortController | null; stopSession: () => void }

const entries = new Map<string, Entry>()

export function holdPoll<T>(
  key: string,
  everyMs: number,
  run: (signal: AbortSignal) => Promise<ApiResult<T>>,
  apply: (result: ApiResult<T>) => void,
  needsSession: boolean,
): () => void {
  const existing = entries.get(key)
  if (existing) {
    existing.holders += 1
    return release(key, existing)
  }
  const entry: Entry = { holders: 1, timer: null, controller: null, stopSession: () => {} }
  entries.set(key, entry)

  const tick = async () => {
    if (entry.timer) clearTimeout(entry.timer)
    entry.timer = null
    entry.controller?.abort()
    if (needsSession && !getSession()) {
      apply({ ok: false, reason: 'signed-out' })
      return
    }
    const controller = new AbortController()
    entry.controller = controller
    const result = await run(controller.signal)
    if (controller.signal.aborted || entries.get(key) !== entry) return
    entry.controller = null
    apply(result)
    // The server refused the session: nothing to ask until the session changes.
    if (!result.ok && result.reason === 'signed-out') return
    entry.timer = setTimeout(() => void tick(), !result.ok && result.reason === 'closed' ? CLOSED_RETRY_MS : everyMs)
  }

  if (needsSession) entry.stopSession = subscribeSession(() => void tick())
  void tick()
  return release(key, entry)
}

function release(key: string, entry: Entry): () => void {
  let released = false
  return () => {
    if (released) return
    released = true
    entry.holders -= 1
    if (entry.holders > 0) return
    if (entry.timer) clearTimeout(entry.timer)
    entry.controller?.abort()
    entry.stopSession()
    if (entries.get(key) === entry) entries.delete(key)
  }
}
