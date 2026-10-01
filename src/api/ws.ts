import { create } from 'zustand'
import { API_BASE } from './config'
import { getSession, sessionToken, subscribeSession } from './session'

// The game server's socket. One per player: the server keeps a single socket per account and tells the older one
// `sessionReplaced` (Server src/sockets/wssOnline.ts), so prices, presence and chat all ride this one connection.
// It opens only with a session (a token-less socket is closed with 1008 'Missing token') and only while something
// listens; without a session every listener simply hears nothing.
//
//   idle         nothing listens, or no session
//   connecting   first open in progress, or open and not yet accepted
//   live         the server accepted the token; frames arrive
//   reconnecting the socket dropped and is retried (1 s, 2 s, 4 s … 30 s)
//   signed-out   the server refused the token twice (1008): no retry until the session changes
//   replaced     the same account opened a socket elsewhere: no retry until the session changes
export type SocketStatus = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'signed-out' | 'replaced'

export const useSocket = create<{ status: SocketStatus }>()(() => ({ status: 'idle' }))

type FrameListener = (payload: unknown) => void

const frameListeners = new Map<string, Set<FrameListener>>()
// Topics beyond the three the server subscribes on connect (pcs, activeMissions, presence), and chat channels.
const topics = new Map<string, number>()
const chatChannels = new Map<string, number>()

const RETRY_MAX_MS = 30_000

let socket: WebSocket | null = null
let opening = false
let retryTimer: ReturnType<typeof setTimeout> | null = null
let attempt = 0
let authRetried = false
let generation = 0
let acceptTimer: ReturnType<typeof setTimeout> | null = null

// The server takes the upgrade first and checks the token after (Server wssOnline.ts: `verifyIdToken`, then the
// message handler): an open socket is not yet an accepted one, and a frame sent before the check is lost. Accepted =
// its first frame (every new socket gets `onlineCount` within 250 ms), or two quiet seconds without a 1008.
const ACCEPT_QUIET_MS = 2_000

function setStatus(status: SocketStatus) {
  if (useSocket.getState().status !== status) useSocket.setState({ status })
}

function wanted(): boolean {
  return frameListeners.size > 0 || topics.size > 0 || chatChannels.size > 0
}

function blocked(): boolean {
  const s = useSocket.getState().status
  return s === 'signed-out' || s === 'replaced'
}

export function socketUrl(token: string): string {
  const base = new URL(API_BASE, typeof location !== 'undefined' ? location.href : 'http://localhost/')
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
  base.search = `?token=${encodeURIComponent(token)}`
  return base.toString()
}

// Only on an accepted socket: before that the server is not listening yet (subscriptions are sent again on accept).
export function sendFrame(type: string, payload?: unknown): boolean {
  if (!socket || socket.readyState !== 1 || useSocket.getState().status !== 'live') return false
  try {
    socket.send(JSON.stringify(payload === undefined ? { type } : { type, payload }))
    return true
  } catch {
    return false
  }
}

function resubscribe() {
  if (topics.size > 0) sendFrame('subscribe', { topics: [...topics.keys()] })
  if (chatChannels.size > 0) sendFrame('chat:subscribe', { channels: [...chatChannels.keys()] })
}

function accepted(ws: WebSocket) {
  if (socket !== ws || useSocket.getState().status === 'live') return
  if (acceptTimer) clearTimeout(acceptTimer)
  acceptTimer = null
  attempt = 0
  authRetried = false
  setStatus('live')
  resubscribe()
}

function dispatch(raw: string) {
  let frame: { type?: unknown; payload?: unknown }
  try {
    frame = JSON.parse(raw) as { type?: unknown; payload?: unknown }
  } catch {
    return
  }
  if (!frame || typeof frame.type !== 'string') return
  if (frame.type === 'sessionReplaced') setStatus('replaced')
  if (frame.type === 'reauthRequired') void refreshAuth()
  for (const l of [...(frameListeners.get(frame.type) ?? [])]) l(frame.payload)
}

// The server warns 10 s before the token expires and waits 15 s for a fresh one.
async function refreshAuth() {
  const token = await sessionToken(true)
  if (token) sendFrame('refreshAuth', { token })
}

function schedule(delayMs?: number) {
  if (retryTimer || !wanted() || !getSession() || blocked()) return
  const wait = delayMs ?? Math.min(RETRY_MAX_MS, 1_000 * 2 ** attempt)
  attempt += 1
  setStatus('reconnecting')
  retryTimer = setTimeout(() => {
    retryTimer = null
    void ensure()
  }, wait)
}

async function ensure() {
  if (socket || opening || retryTimer || !wanted() || blocked() || typeof WebSocket === 'undefined') return
  if (!getSession()) {
    setStatus('idle')
    return
  }
  opening = true
  const gen = generation
  if (attempt === 0) setStatus('connecting')
  const token = await sessionToken(authRetried)
  opening = false
  if (gen !== generation || socket || !wanted()) return
  if (!token) {
    setStatus('signed-out')
    return
  }
  let ws: WebSocket
  try {
    ws = new WebSocket(socketUrl(token))
  } catch {
    schedule()
    return
  }
  socket = ws
  ws.onopen = () => {
    if (socket !== ws) return
    acceptTimer = setTimeout(() => accepted(ws), ACCEPT_QUIET_MS)
  }
  ws.onmessage = (event) => {
    accepted(ws)
    dispatch(String(event.data))
  }
  ws.onerror = () => ws.close()
  ws.onclose = (event) => {
    if (socket !== ws) return
    socket = null
    if (acceptTimer) clearTimeout(acceptTimer)
    acceptTimer = null
    if (blocked()) return
    // 1008: 'Missing token' or 'Auth failed'. One fresh token, then signed out.
    if (event.code === 1008) {
      if (!authRetried) {
        authRetried = true
        schedule(0)
      } else {
        setStatus('signed-out')
      }
      return
    }
    schedule()
  }
}

function close() {
  generation += 1
  if (retryTimer) clearTimeout(retryTimer)
  retryTimer = null
  if (acceptTimer) clearTimeout(acceptTimer)
  acceptTimer = null
  opening = false
  const ws = socket
  socket = null
  ws?.close()
}

function settleIdle() {
  if (wanted()) return
  close()
  attempt = 0
  setStatus('idle')
}

// A new session (or none) starts over: the old socket belonged to someone else.
subscribeSession(() => {
  close()
  attempt = 0
  authRetried = false
  setStatus('idle')
  void ensure()
})

export function onFrame(type: string, listener: FrameListener): () => void {
  let set = frameListeners.get(type)
  if (!set) frameListeners.set(type, (set = new Set()))
  set.add(listener)
  void ensure()
  return () => {
    set.delete(listener)
    if (set.size === 0) frameListeners.delete(type)
    settleIdle()
  }
}

function hold(map: Map<string, number>, key: string, onFirst: () => void, onLast: () => void): () => void {
  map.set(key, (map.get(key) ?? 0) + 1)
  if (map.get(key) === 1) onFirst()
  void ensure()
  let released = false
  return () => {
    if (released) return
    released = true
    const n = (map.get(key) ?? 1) - 1
    if (n > 0) map.set(key, n)
    else {
      map.delete(key)
      onLast()
    }
    settleIdle()
  }
}

// Held while someone needs the topic's frames (presence → onlineCount, notifications → notificationReceived …).
export function wantTopic(topic: string): () => void {
  return hold(topics, topic, () => sendFrame('subscribe', { topics: [topic] }), () => sendFrame('unsubscribe', { topics: [topic] }))
}

export function wantChatChannel(channel: string): () => void {
  return hold(
    chatChannels,
    channel,
    () => sendFrame('chat:subscribe', { channels: [channel] }),
    () => sendFrame('chat:unsubscribe', { channels: [channel] }),
  )
}
