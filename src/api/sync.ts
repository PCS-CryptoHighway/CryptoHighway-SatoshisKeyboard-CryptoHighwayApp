import { setServerOffset, setTrainOffset } from '../core/clock'
import { startCrowdPresence } from '../store/crowd'
import { useServer } from '../store/server'
import { holdPoll } from './poll'
import { getSession, subscribeSession } from './session'
import { fetchBootstrap, fetchNotices, fetchServerTime, fetchSourceTrail, fetchUnreadCount, wallEpochMs, type ServerTime } from './sk'
import { onFrame, wantTopic } from './ws'

// What the game keeps in step with the server for the whole visit (main.tsx). Public answers come at once; what
// needs a player waits for a session (W3) and starts by itself when one arrives.
//   GET /sk/time         → the game clock's offset and the Train clock's wall offset (core/clock.ts), every 10 minutes
//   GET /sk/bootstrap    → which SK surfaces the server has open, every 5 minutes
//   GET /sk/kaynak-izi   → the source trail, once, and again every hour
//   WS presence          → the online count (store/crowd.ts), with the server as crowd source
//   notifications        → unread count and newest page; WS `notificationReceived` asks again

export const TIME_SYNC_MS = 10 * 60_000
export const BOOTSTRAP_MS = 5 * 60_000
export const TRAIL_MS = 60 * 60_000
export const NOTICES_MS = 5 * 60_000
// A measured offset smaller than this is the round trip's noise, not a wrong clock.
export const OFFSET_NOISE_MS = 250

// The server's clock against this browser's: the server read its clock about halfway through the round trip.
export function offsetFrom(time: ServerTime, sentAt: number, receivedAt: number): number {
  return time.epochMs + (receivedAt - sentAt) / 2 - receivedAt
}
// iOS issue 500 (SKOyunSaati.hizala → trainSaat): the same answer's WALL instant `epochMs − saatOfsetMs` against this browser's.
export function wallOffsetFrom(time: ServerTime, sentAt: number, receivedAt: number): number {
  return wallEpochMs(time) + (receivedAt - sentAt) / 2 - receivedAt
}
// One noise rule for both clocks: an offset under OFFSET_NOISE_MS is the round trip, not a wrong clock.
export const denoised = (ms: number) => (Math.abs(ms) >= OFFSET_NOISE_MS ? ms : 0)

async function measureTime(signal: AbortSignal) {
  const sentAt = Date.now()
  const r = await fetchServerTime(signal)
  if (!r.ok) return r
  const receivedAt = Date.now()
  const offset = offsetFrom(r.data, sentAt, receivedAt)
  const before = useServer.getState().offsetMs
  if (before == null || Math.abs(offset - before) >= OFFSET_NOISE_MS) {
    useServer.setState({ offsetMs: Math.round(offset) })
    setServerOffset(denoised(offset))
  }
  // The Train clock follows every answer (a presenter offset moves `epochMs`, never the wall instant).
  setTrainOffset(denoised(wallOffsetFrom(r.data, sentAt, receivedAt)))
  return r
}

function startNotices(): () => void {
  let stopPoll: (() => void) | null = null
  let shownFor: string | null = null
  const follow = () => {
    stopPoll?.()
    stopPoll = null
    const uid = getSession()?.uid ?? null
    // Another player's notifications never stay on screen.
    if (uid !== shownFor) useServer.setState({ notices: null, unread: null })
    shownFor = uid
    if (!uid) return
    stopPoll = holdPoll(
      `notifications:${uid}`,
      NOTICES_MS,
      async (signal) => {
        const [page, unread] = await Promise.all([fetchNotices(uid, 20, signal), fetchUnreadCount(uid, signal)])
        if (!signal.aborted) useServer.setState({ unread: unread.ok ? unread.data : null })
        return page
      },
      (r) => useServer.setState({ notices: r.ok ? r.data.items : null }),
      true,
    )
  }
  const stopSession = subscribeSession(follow)
  const stopTopic = wantTopic('notifications')
  // A new notification for this player: read the page again rather than trust a partial frame.
  const stopFrames = onFrame('notificationReceived', follow)
  follow()
  return () => {
    stopPoll?.()
    stopSession()
    stopTopic()
    stopFrames()
  }
}

export function startServerSync(): () => void {
  const stops = [
    holdPoll('sk/time', TIME_SYNC_MS, measureTime, () => {}, false),
    holdPoll('sk/bootstrap', BOOTSTRAP_MS, fetchBootstrap, (r) => useServer.setState({ flags: r.ok ? r.data.globalFlags : null }), false),
    holdPoll(
      'sk/kaynak-izi',
      TRAIL_MS,
      fetchSourceTrail,
      // The trail is a record, not a live number: a missed read keeps the last real copy; a closed surface drops it.
      (r) => {
        if (r.ok) useServer.setState({ trail: Object.fromEntries(r.data.kayitlar.map((k) => [k.kod, k])) })
        else if (r.reason === 'closed') useServer.setState({ trail: null })
      },
      false,
    ),
    startCrowdPresence(),
    startNotices(),
  ]
  return () => stops.forEach((stop) => stop())
}
