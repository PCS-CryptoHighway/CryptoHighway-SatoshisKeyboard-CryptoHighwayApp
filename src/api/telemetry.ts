import { serverOffset } from '../core/clock'
import { latencyStats } from '../core/input-latency'
import { BUILD_SHA } from '../core/version'
import { currentLang } from '../i18n/lang'
import { apiPost } from './client'
import { TELEMETRY } from './config'
import { useSocket } from './ws'

// W8 · one performance record per visit, to an endpoint the server already has: POST /logs/error (public, strict
// body, a PII gate, 30 a minute per device; Server src/features/ui-log). Born closed: VITE_SK_TELEMETRY=on opens it.
// It carries no word a player typed and no identity: input-to-frame latency, the build, the language, the screen's
// path (no query), the clock offset and the socket state.

export const PERF_MESSAGE = 'sk-perf'
// Long enough to have measured real play, short enough that most visits report once.
export const PERF_AFTER_MS = 60_000
export const PERF_MIN_SAMPLES = 20

// Keys the server's schema accepts (ui-log.schema.ts uiLogBodySchema, `.strict()`), and their length caps.
export type PerfRecord = {
  message: string
  url: string
  userAgent: string
  appVersion: string
  locale: string
  meta: { inputToFrameP50Ms: number; inputToFrameP95Ms: number; samples: number; serverOffsetMs: number; socket: string }
}

export function perfRecord(): PerfRecord | null {
  const stats = latencyStats()
  if (stats.count < PERF_MIN_SAMPLES) return null
  const path = typeof location !== 'undefined' ? location.pathname : ''
  const agent = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  return {
    message: PERF_MESSAGE,
    url: path.slice(0, 2_048),
    userAgent: agent.slice(0, 256),
    appVersion: `web-${BUILD_SHA}`.slice(0, 64),
    locale: currentLang(),
    meta: {
      inputToFrameP50Ms: Math.round(stats.p50 * 10) / 10,
      inputToFrameP95Ms: Math.round(stats.p95 * 10) / 10,
      samples: stats.count,
      serverOffsetMs: serverOffset(),
      socket: useSocket.getState().status,
    },
  }
}

let sent = false

export function startTelemetry(): () => void {
  if (!TELEMETRY || sent) return () => {}
  const timer = setTimeout(() => {
    const record = perfRecord()
    if (!record) return
    sent = true
    void apiPost('/logs/error', record, () => true)
  }, PERF_AFTER_MS)
  return () => clearTimeout(timer)
}
