import { authStatus, ensureGuestSession } from '../../api/auth'
import { getSession } from '../../api/session'
import { fetchOnboardingGate, fetchStrike, nextPollMs, postStrike, postStrikeClose, strikeFailure, type StrikeResult, type StrikeSide } from '../../api/strike'
import { clock } from '../../core/clock'
import { refresh } from '../../store/sunucu/ekonomi'
import { useOnboarding } from './onboarding'

// The First Strike's flow, on the game server (the same steps as iOS SKUyanisAkisi and RN sk/uyanis/akis.ts):
//   gate   — a session and GET /sk/onboarding 200; otherwise the keys are closed and say why. With sign-in set up on
//            this build and no session yet, the keys open and the press makes the guest first (Blok 152).
//   open   — after the keyboard's transform, POST the side; a refusal goes back to the offer with its reason.
//   follow — one GET a second (the last one at the server's `remainingMs`) until the server answers a result.
//   close  — CLOSE NOW asks the server; without a price (409 PRICE_OFFLINE) the strike stays open and closes itself.
// No number is made here: the price, the PnL, the costs, the gold and the field are the server's.

export const TRANSFORM_MS = 900

// Each start or stop begins a new run; an answer that comes back for an older run is dropped.
let run = 0
let timer: ReturnType<typeof setTimeout> | null = null
let following: string | null = null
// The POST is on its way (between the transform and the server's answer).
let opening = false

const o = () => useOnboarding.getState()

function clearTimer() {
  if (timer) clearTimeout(timer)
  timer = null
}

export function stopStrikeFlow(): void {
  run++
  clearTimer()
  following = null
  opening = false
}

// A strike is on its way to, or followed on, the server (the presenter's jumps are not).
export function strikeFlowActive(): boolean {
  return following != null || timer != null || opening
}

export async function loadStrikeGate(): Promise<void> {
  const uid = getSession()?.uid
  if (!uid) {
    o().patch({ gate: authStatus() === 'unconfigured' ? 'closed' : 'guest' })
    return
  }
  o().patch({ gate: 'asking' })
  const r = await fetchOnboardingGate()
  if (getSession()?.uid !== uid) return
  const rewarded = r.ok ? r.data.firstStrikeRewarded : null
  o().patch({ gate: r.ok ? 'open' : 'closed', ...(rewarded != null && r.ok ? { firstStrikePaid: { uid, rewarded, gold: r.data.firstStrikeGold } } : {}) })
}

export function startStrike(side: StrikeSide): void {
  const gate = o().gate
  if ((gate !== 'open' && gate !== 'guest') || strikeFlowActive()) return
  stopStrikeFlow()
  const mine = run
  o().patch({ beat: 'strike-live', strike: null, outcome: null, strikeNote: null, guestNote: null, closing: false })
  timer = setTimeout(() => void open(mine, side), TRANSFORM_MS)
}

async function open(mine: number, side: StrikeSide) {
  timer = null
  opening = true
  // No session yet: the press makes the guest (POST /users/guest), then asks the gate for that account.
  if (!getSession()) {
    const g = await ensureGuestSession()
    if (mine !== run) return
    if (!g.ok) {
      opening = false
      o().patch({ beat: 'strike-offer', strike: null, guestNote: g.reason, ...(g.reason === 'unconfigured' ? { gate: 'closed' as const } : {}) })
      return
    }
  }
  if (o().gate !== 'open') {
    await loadStrikeGate()
    if (mine !== run) return
    if (o().gate !== 'open') {
      opening = false
      o().patch({ beat: 'strike-offer', strike: null, strikeNote: 'modulKapali' })
      return
    }
  }
  const r = await postStrike(side)
  if (mine !== run) return
  opening = false
  if (!r.ok) {
    const note = strikeFailure(r)
    o().patch({ beat: 'strike-offer', strike: null, strikeNote: note, ...(note === 'modulKapali' ? { gate: 'closed' as const } : {}) })
    return
  }
  const a = r.data
  // The server's own span (its two ISO instants), counted from now on this device.
  const span = Date.parse(a.endsAt) - Date.parse(a.openedAt)
  const remaining = Number.isFinite(span) ? Math.max(0, span) : 0
  following = a.strikeId
  o().patch({ strike: { open: a, live: null, endsAtMs: clock.now() + remaining } })
  follow(mine, nextPollMs(remaining))
}

function follow(mine: number, afterMs: number) {
  timer = setTimeout(() => void poll(mine), afterMs)
}

async function poll(mine: number) {
  timer = null
  const id = following
  if (!id) return
  const r = await fetchStrike(id)
  if (mine !== run) return
  if (r.ok) {
    if (r.data.status !== 'OPEN') {
      settle(r.data)
      return
    }
    const cur = o().strike
    if (cur) o().patch({ strike: { ...cur, live: r.data, endsAtMs: clock.now() + Math.max(0, r.data.remainingMs) } })
    follow(mine, nextPollMs(r.data.remainingMs))
    return
  }
  if (r.reason === 'signed-out') {
    // The session is gone: nothing can be asked. The strike closes itself on the server.
    stopStrikeFlow()
    o().patch({ beat: 'strike-offer', strike: null, strikeNote: 'modulKapali', gate: 'closed', closing: false })
    return
  }
  // No answer: the strike runs on at the server; the card draws OFFLINE and no number (RN akis.ts).
  const cur = o().strike
  if (cur?.live) o().patch({ strike: { ...cur, live: { ...cur.live, live: false, price: null, pnlNet: null, pnlPct: null } } })
  follow(mine, nextPollMs(null))
}

export async function closeStrike(): Promise<void> {
  const id = following
  if (!id || o().closing || o().beat !== 'strike-live') return
  const mine = run
  o().patch({ closing: true, strikeNote: null })
  const r = await postStrikeClose(id)
  if (mine !== run) return
  if (r.ok) {
    settle(r.data)
    return
  }
  // 409 PRICE_OFFLINE: the server kept the strike open; the timer closes it. The polls go on.
  o().patch({ closing: false, strikeNote: strikeFailure(r) })
}

function settle(result: StrikeResult) {
  stopStrikeFlow()
  const s = o()
  o().patch({
    beat: 'strike-result',
    outcome: result,
    strikes: s.strikes + 1,
    closing: false,
    strikeNote: null,
    strike: s.strike ? { ...s.strike, live: null } : null,
  })
  // The gold went into the server's ledger: the balance is asked again, nothing is added here.
  void refresh('wallet')
}
