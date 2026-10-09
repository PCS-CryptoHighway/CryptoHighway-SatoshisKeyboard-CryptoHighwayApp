// Who the player is, as Firebase and the game server agree (W3-kimlik, WEB-MIMARI-NOTU §8 G;
// MIMARI-NOT-WEB-KIMLIK-2026-10-09). This is the only file that talks to the Firebase SDK.
//
//   startAuth()           main.tsx: onAuthStateChanged → setSession (uid + live token) → GET /users/{uid} → handle
//   ensureGuestSession()  the strike press: signInAnonymously once, then POST /users/guest { platform: 'WEB' }
//                         (no birth date: Server S-web-1; the 17+ gate waits for the connect step)
//   linkProvider(kind)    the wallet sheet: linkWithPopup (Apple | Google) → fresh token →
//                         POST /sk/wallet/link { provider, birthDate? } (store/sunucu/ekonomi linkWallet)
//
// Without the four VITE_FIREBASE_* values nothing is initialised and nothing is asked: the game says sign-in is not set
// up on this build (closed + reason), it never pretends. Every refusal is the server's, read as iOS reads it
// (SKUyanisCuzdanServisi.swift SKCuzdanHatasi.sinifla). "Connected" has one meaning: Apple or Google proven by the
// token (DERSLER KARAR 36) — Passkey → Sign in with Apple, Social → Google (plan §0.3 Uyanis).
import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  OAuthProvider,
  getAuth,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithCredential,
  type Auth,
  type AuthCredential,
  type User,
} from 'firebase/auth'
import { create } from 'zustand'
import { linkWallet } from '../store/sunucu/ekonomi'
import { apiGet, apiPost, inData, type ApiFailure, type ApiResult, type Parse } from './client'
import type { WalletLink, WalletProvider } from './ekonomi'
import { getSession, setSession, setSessionHandle, type Session } from './session'

// ── configuration ───────────────────────────────────────────────────────────

export const FIREBASE_ENV = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID'] as const
export type FirebaseConfig = { apiKey: string; authDomain: string; projectId: string; appId: string }

// All four or nothing: a half config is not a config.
export function firebaseConfig(env: Record<string, unknown> = import.meta.env ?? {}): FirebaseConfig | null {
  const values = FIREBASE_ENV.map((k) => env[k])
  if (!values.every((v) => typeof v === 'string' && v.trim() !== '')) return null
  const [apiKey, authDomain, projectId, appId] = values as string[]
  return { apiKey: apiKey!, authDomain: authDomain!, projectId: projectId!, appId: appId! }
}

// ── state ───────────────────────────────────────────────────────────────────

//   'unconfigured' — no Firebase values in this build: sign-in closed, reason shown
//   'signed-out'   — configured, nobody signed in yet (the strike press opens the guest)
//   'guest'        — an anonymous Firebase user (the server row is born by ensureGuestSession)
//   'account'      — Apple or Google on the token (what the server calls connected, KARAR 36)
export type AuthStatus = 'unconfigured' | 'signed-out' | 'guest' | 'account'
export const useAuth = create<{ status: AuthStatus }>()(() => ({ status: 'unconfigured' }))

export function authStatus(): AuthStatus {
  return useAuth.getState().status
}

let app: FirebaseApp | null = null
let auth: Auth | null = null
let stopWatching: (() => void) | null = null

function instance(): Auth | null {
  if (auth) return auth
  const config = firebaseConfig()
  if (!config) return null
  app = initializeApp(config)
  auth = getAuth(app)
  return auth
}

// Tests only: forget the app so the next call reads the environment again.
export function resetAuth(): void {
  stopWatching?.()
  stopWatching = null
  app = null
  auth = null
  useAuth.setState({ status: 'unconfigured' })
}

// ── Firebase ↔ server provider names ────────────────────────────────────────

// The server proves a provider by this id in the token's `firebase.identities` / `sign_in_provider`
// (Server sk-cuzdan/cuzdan.service.ts FIREBASE_SAGLAYICI).
export const FIREBASE_PROVIDER_ID: Record<WalletProvider, string> = { APPLE: 'apple.com', GOOGLE: 'google.com' }

// The sheet's kinds that connect an account. Passkey → Sign in with Apple, Social → Google (plan §0.3 Uyanis).
export type LinkKind = 'passkey' | 'social-google' | 'social-apple'
export const PROVIDER_OF: Record<LinkKind, WalletProvider> = { passkey: 'APPLE', 'social-apple': 'APPLE', 'social-google': 'GOOGLE' }

function providerFor(provider: WalletProvider): GoogleAuthProvider | OAuthProvider {
  if (provider === 'GOOGLE') return new GoogleAuthProvider()
  const apple = new OAuthProvider(FIREBASE_PROVIDER_ID.APPLE)
  apple.addScope('email')
  apple.addScope('name')
  return apple
}

function statusOf(user: User | null): AuthStatus {
  if (!user) return 'signed-out'
  const ids = new Set(user.providerData.map((p) => p.providerId))
  return !user.isAnonymous && (ids.has(FIREBASE_PROVIDER_ID.APPLE) || ids.has(FIREBASE_PROVIDER_ID.GOOGLE)) ? 'account' : 'guest'
}

// ── the session ─────────────────────────────────────────────────────────────

// The token is always the CURRENT user's: after a link or a switch the same session object keeps working.
function sessionOf(user: User): Session {
  return {
    uid: user.uid,
    token: async (forceRefresh) => {
      const u = auth?.currentUser
      return u && u.uid === user.uid ? u.getIdToken(forceRefresh) : null
    },
  }
}

function adopt(user: User | null): void {
  if (user) {
    if (getSession()?.uid !== user.uid) setSession(sessionOf(user))
  } else setSession(null)
  useAuth.setState({ status: statusOf(user) })
}

// GET /users/{id} → { data: { username, roles, … } } · Server user.service.ts getUser (self: USER role may read itself).
type Me = { username: string; roles: string[] }
const parseMe: Parse<Me> = inData((body) => {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  const username = typeof b?.username === 'string' ? b.username : null
  const roles = Array.isArray(b?.roles) ? b.roles.filter((r): r is string => typeof r === 'string') : []
  return username ? { username, roles } : null
})

async function readHandle(uid: string): Promise<void> {
  const r = await apiGet(`/users/${encodeURIComponent(uid)}`, parseMe, { auth: true })
  if (r.ok && getSession()?.uid === uid) setSessionHandle(r.data.username)
}

// main.tsx, once. Unconfigured: the status says so and no listener is installed.
export function startAuth(): void {
  const a = instance()
  if (!a) {
    useAuth.setState({ status: 'unconfigured' })
    return
  }
  stopWatching?.()
  stopWatching = onAuthStateChanged(a, (user) => {
    adopt(user)
    if (user) void readHandle(user.uid)
  })
}

// ── the guest (strike press) ────────────────────────────────────────────────

// POST /users/guest body — platform only (Server user.schema.ts createGuestUserSchema: WEB may leave birthDate out).
export const GUEST_BODY = { platform: 'WEB' } as const
// 403 codes that mean the door is shut for this build/account, not a fault of the player.
export const GUEST_CLOSED_CODES = ['GUEST_DISABLED'] as const

type GuestRow = { id: string; username: string }
const parseGuest: Parse<GuestRow> = inData((body) => {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : null
  return typeof b?.id === 'string' && typeof b.username === 'string' ? { id: b.id, username: b.username } : null
})

export type GuestFailure = 'unconfigured' | ApiFailure
export type GuestResult = { ok: true } | { ok: false; reason: GuestFailure }

export async function ensureGuestSession(): Promise<GuestResult> {
  const a = instance()
  if (!a) return { ok: false, reason: 'unconfigured' }
  let user = a.currentUser
  if (!user) {
    try {
      user = (await signInAnonymously(a)).user
    } catch {
      return { ok: false, reason: 'offline' }
    }
  }
  // onAuthStateChanged may not have run yet; the server call needs the session now.
  adopt(user)
  const r = await apiPost('/users/guest', GUEST_BODY, parseGuest, { auth: true })
  if (r.ok) {
    if (getSession()?.uid === r.data.id) setSessionHandle(r.data.username)
    return { ok: true }
  }
  if (r.reason === 'closed') return { ok: false, reason: 'closed' }
  if (r.reason === 'refused' && r.status === 403 && (GUEST_CLOSED_CODES as readonly string[]).includes(r.code ?? '')) return { ok: false, reason: 'closed' }
  return { ok: false, reason: r.reason }
}

// ── connecting Apple or Google (the wallet sheet) ────────────────────────────

// The server's refusal codes on this path (cuzdan.service.ts cuzdanBagla → guest.service.ts linkGuestAccount →
// user.mapper.ts assertAdult), each read as one reason below.
export const LINK_CODES = ['PROVIDER_PROOF_REQUIRED', 'EMAIL_PROOF_REQUIRED', 'EMAIL_TAKEN', 'BIRTH_DATE_REQUIRED', 'AGE_REQUIREMENT_NOT_MET', 'ACCOUNT_REQUIRED', 'ACCOUNT_LINK_REQUIRED'] as const

//   'unconfigured'  — no Firebase in this build
//   'signed-out'    — no Firebase user yet (the sheet opens the guest first)
//   'cancelled'     — the player closed the Apple/Google window
//   'popupBlocked'  — the browser blocked the window
//   'identityTaken' — that Apple/Google identity is another account's and could not be signed in to
//   'proof'         — 403 PROVIDER_PROOF_REQUIRED / EMAIL_PROOF_REQUIRED
//   'emailTaken'    — 409 EMAIL_TAKEN
//   'birthDate'     — 400 BIRTH_DATE_REQUIRED / VALIDATION_ERROR: the web guest must give a birth date (S-web-1 D8)
//   'underage'      — 403 AGE_REQUIREMENT_NOT_MET
//   'closed'        — 404 · 401 · 409 ACCOUNT_REQUIRED · 403 ACCOUNT_LINK_REQUIRED · provider off in the console
//   'unreachable'   — network, 5xx, a shape that is not the contract
export type LinkFailure = 'unconfigured' | 'signed-out' | 'cancelled' | 'popupBlocked' | 'identityTaken' | 'proof' | 'emailTaken' | 'birthDate' | 'underage' | 'closed' | 'unreachable'
export type LinkResult = { ok: true; provider: WalletProvider; switched: boolean; wallet: WalletLink } | { ok: false; reason: LinkFailure }

export function linkFailure(r: Extract<ApiResult<unknown>, { ok: false }>): LinkFailure {
  if (r.reason === 'signed-out' || r.reason === 'closed') return 'closed'
  if (r.reason !== 'refused') return 'unreachable'
  switch (r.code) {
    case 'PROVIDER_PROOF_REQUIRED':
    case 'EMAIL_PROOF_REQUIRED':
      return 'proof'
    case 'EMAIL_TAKEN':
      return 'emailTaken'
    case 'BIRTH_DATE_REQUIRED':
    case 'VALIDATION_ERROR':
      return 'birthDate'
    case 'AGE_REQUIREMENT_NOT_MET':
      return 'underage'
    case 'ACCOUNT_REQUIRED':
    case 'ACCOUNT_LINK_REQUIRED':
      return 'closed'
    default:
      return 'unreachable'
  }
}

const codeOf = (e: unknown): string => (e && typeof e === 'object' && typeof (e as { code?: unknown }).code === 'string' ? (e as { code: string }).code : '')

function firebaseFailure(e: unknown): LinkFailure {
  switch (codeOf(e)) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return 'cancelled'
    case 'auth/popup-blocked':
      return 'popupBlocked'
    case 'auth/operation-not-allowed':
      return 'closed'
    default:
      return 'unreachable'
  }
}

const TAKEN = new Set(['auth/credential-already-in-use', 'auth/email-already-in-use', 'auth/account-exists-with-different-credential'])

// `birthDate` (YYYY-MM-DD) only when the server asked for it (a web guest born without one).
export async function linkProvider(kind: LinkKind, birthDate?: string): Promise<LinkResult> {
  const a = instance()
  if (!a) return { ok: false, reason: 'unconfigured' }
  const user = a.currentUser
  if (!user) return { ok: false, reason: 'signed-out' }
  const provider = PROVIDER_OF[kind]
  const popup = providerFor(provider)
  let switched = false
  try {
    await linkWithPopup(user, popup)
  } catch (e) {
    if (!TAKEN.has(codeOf(e))) return { ok: false, reason: firebaseFailure(e) }
    // §8 G: the identity already belongs to another account → sign in to that account. The guest's progress stays
    // with the guest row (the server merges nothing).
    const credential: AuthCredential | null = (provider === 'GOOGLE' ? GoogleAuthProvider : OAuthProvider).credentialFromError(e as never)
    if (!credential) return { ok: false, reason: 'identityTaken' }
    try {
      await signInWithCredential(a, credential)
    } catch (e2) {
      return { ok: false, reason: firebaseFailure(e2) }
    }
    switched = true
  }
  const current = a.currentUser
  if (!current) return { ok: false, reason: 'signed-out' }
  adopt(current)
  // The server reads the new provider from the token: a fresh one, never the cached anonymous token.
  try {
    await current.getIdToken(true)
  } catch {
    return { ok: false, reason: 'unreachable' }
  }
  const r = await linkWallet(provider, birthDate)
  if (!r.ok) return { ok: false, reason: linkFailure(r) }
  void readHandle(current.uid)
  return { ok: true, provider, switched, wallet: r.data }
}
