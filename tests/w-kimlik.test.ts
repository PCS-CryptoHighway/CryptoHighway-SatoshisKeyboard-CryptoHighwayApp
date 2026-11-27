// W3-kimlik (Web Blok 152, WEB-MIMARI-NOTU §8 G + MIMARI-NOT-WEB-KIMLIK-2026-10-09): the web signs in.
//   - Firebase Web SDK, configured by four VITE_FIREBASE_* values; without all four nothing is initialised, nothing is
//     asked, and the game says so in its own words (closed + reason, live language).
//   - A guest is born on the strike press: signInAnonymously → POST /users/guest { platform: 'WEB' } (no birth date,
//     Server S-web-1). The server's codename becomes the session handle.
//   - Connecting = Apple or Google proven by the token (DERSLER KARAR 36): linkWithPopup → fresh token →
//     POST /sk/wallet/link { provider, birthDate? }. Passkey → Sign in with Apple, Social → Google (plan §0.3 Uyanış).
//   - An identity that already belongs to another account signs in to that account (§8 G: 409 → signInWithCredential).
//   - Every refusal is the server's, mapped as iOS maps it (SKUyanisCuzdanServisi.swift SKCuzdanHatasi.sinifla).
//
// The Firebase SDK is faked here (no network, no console). The Server contract is read from the Server's own source
// (SK_SERVER_DIR, default ../Server; ref pinned to 9a2ed6a2 = Server-136). No Server = not measured (skipped), never green.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ledgerAsWritten } from './helpers/tr-onay'

type FakeUser = { uid: string; isAnonymous: boolean; providerData: { providerId: string }[]; getIdToken: ReturnType<typeof vi.fn> }

const fb = vi.hoisted(() => ({
  currentUser: null as FakeUser | null,
  listeners: [] as ((u: FakeUser | null) => void)[],
  initializeApp: vi.fn(() => ({ name: 'fake' })),
  signInAnonymously: vi.fn(),
  linkWithPopup: vi.fn(),
  signInWithCredential: vi.fn(),
  credentialFromError: vi.fn(),
}))

vi.mock('firebase/app', () => ({ initializeApp: fb.initializeApp }))
vi.mock('firebase/auth', () => ({
  getAuth: () => ({
    get currentUser() {
      return fb.currentUser
    },
  }),
  onAuthStateChanged: (_auth: unknown, cb: (u: FakeUser | null) => void) => {
    fb.listeners.push(cb)
    cb(fb.currentUser)
    return () => {}
  },
  signInAnonymously: fb.signInAnonymously,
  linkWithPopup: fb.linkWithPopup,
  signInWithCredential: fb.signInWithCredential,
  GoogleAuthProvider: class {
    providerId = 'google.com'
    static credentialFromError = fb.credentialFromError
  },
  OAuthProvider: class {
    providerId: string
    scopes: string[] = []
    constructor(id: string) {
      this.providerId = id
    }
    addScope(s: string) {
      this.scopes.push(s)
    }
    static credentialFromError = fb.credentialFromError
  },
}))

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = '9a2ed6a2' // Server Blok 136: S-web-1 in (WEB guest without birth date; WEB scope of GUEST_ENABLED)
const PRESENT = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })

const ENV = { VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_AUTH_DOMAIN: 'd.example', VITE_FIREBASE_PROJECT_ID: 'p', VITE_FIREBASE_APP_ID: 'a' }
const configure = (env: Record<string, string> = ENV) => {
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v)
}

const user = (uid: string, anonymous = true, providers: string[] = []): FakeUser => ({
  uid,
  isAnonymous: anonymous,
  providerData: providers.map((providerId) => ({ providerId })),
  getIdToken: vi.fn(async () => 'tok'),
})

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown }
const calls: Call[] = []
// Answers by path: a function of the call, or a recorded { status, body }.
type Answer = { status: number; body?: unknown } | null
let answers: Record<string, Answer | ((c: Call) => Answer)> = {}
function serve() {
  calls.length = 0
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = url.replace(/^.*\/sk-api/, '')
      const c: Call = { url: path, method: init.method ?? 'GET', headers: (init.headers as Record<string, string>) ?? {}, body: init.body ? JSON.parse(String(init.body)) : undefined }
      calls.push(c)
      const key = Object.keys(answers).find((k) => path === k || path.startsWith(`${k}?`))
      const a = key ? answers[key] : undefined
      const r = typeof a === 'function' ? a(c) : a
      if (r === null) throw new TypeError('fetch failed')
      if (r === undefined) return new Response(JSON.stringify({ status: 'error', message: 'not found' }), { status: 404 })
      return new Response(r.body === undefined ? '' : JSON.stringify(r.body), { status: r.status })
    }),
  )
}
// Every sign-in is followed by GET /users/{uid} (the handle); `server()` is every other call.
const server = () => calls.filter((c) => !/^\/users\/(?!guest)/.test(c.url))
const GUEST_OK = { status: 201, body: { data: { id: 'anon-1', username: 'quiet_ledger', isGuest: true, platform: 'WEB' } } }
const WALLET_OK = {
  status: 201,
  body: {
    connected: true,
    provider: 'GOOGLE',
    account: { guest: false, linked: true },
    balances: { usdCents: 1_000_000, gold: 500, h2oCenti: 10_000, keyUnits: 0 },
    keyboard: { equipped: null },
    activity: [],
    connectPrompt: { canAsk: false, asksLeft: 0 },
    created: true,
  },
}

async function auth() {
  const m = await import('../src/api/auth')
  m.resetAuth()
  return m
}
const session = async () => import('../src/api/session')

beforeEach(() => {
  fb.currentUser = null
  fb.listeners.length = 0
  fb.initializeApp.mockClear()
  fb.signInAnonymously.mockReset()
  fb.linkWithPopup.mockReset()
  fb.signInWithCredential.mockReset()
  fb.credentialFromError.mockReset()
  answers = {}
  serve()
})
afterEach(async () => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  ;(await session()).setSession(null)
  ;(await auth()).resetAuth()
})

describe.skipIf(!PRESENT)(`K · Server contract (${SHA}): guest birth, WEB scope, link body and codes`, () => {
  it('K1 POST /users/guest: platform WEB is a value, birthDate optional, and only WEB may leave it out — the web sends { platform: "WEB" } alone', async () => {
    const schema = show('src/features/user/user.schema.ts')
    expect(schema).toContain("platform: z.enum(['IOS', 'ANDROID', 'WEB']")
    expect(schema).toContain('birthDate: birthDateSchema.optional()')
    expect(schema).toContain("if (body.platform !== 'WEB' && body.birthDate === undefined)")
    const route = show('src/features/user/user.route.ts')
    expect(route).toContain("router.post('/guest', guestBirthLimiter, validator(createGuestUserSchema), createGuestUserHandler)")
    const { GUEST_BODY } = await auth()
    expect(GUEST_BODY).toEqual({ platform: 'WEB' })
  })

  it('K2 the WEB guest opens only with GUEST_ENABLED + SK_BOOTSTRAP_ENABLED + SK_WEB_ENABLED; closed = 403 GUEST_DISABLED, which the web reads as closed', async () => {
    const svc = show('src/features/user/guest.service.ts')
    expect(svc).toContain("if (!flags.GUEST_ENABLED?.enabled) {")
    expect(svc).toContain("input.platform === 'WEB' &&")
    expect(svc).toContain('!(flags.SK_BOOTSTRAP_ENABLED?.enabled && flags.SK_WEB_ENABLED?.enabled)')
    expect(svc.match(/'GUEST_DISABLED'/g)?.length).toBe(2)
    const { GUEST_CLOSED_CODES } = await auth()
    expect(GUEST_CLOSED_CODES).toEqual(['GUEST_DISABLED'])
  })

  it('K3 POST /sk/wallet/link: provider APPLE|GOOGLE, birthDate optional (asked of a birth-date-less guest); Firebase provider ids as the server proves them', async () => {
    const ctrl = show('src/features/sk-cuzdan/cuzdan.controller.ts')
    expect(ctrl).toContain('provider: z.nativeEnum(SkWalletProvider')
    expect(ctrl).toContain('birthDate: z.unknown().optional()')
    const svc = show('src/features/sk-cuzdan/cuzdan.service.ts')
    expect(svc).toMatch(/FIREBASE_SAGLAYICI: Record<SkWalletProvider, string> = \{\s*APPLE: 'apple\.com',\s*GOOGLE: 'google\.com',?\s*\}/)
    expect(show('src/features/sk/sk.kimlikli.route.ts')).toContain("router.post('/wallet/link', validator(cuzdanBaglaSchema), cuzdanBaglaHandler)")
    const { FIREBASE_PROVIDER_ID, PROVIDER_OF } = await auth()
    expect(FIREBASE_PROVIDER_ID).toEqual({ APPLE: 'apple.com', GOOGLE: 'google.com' })
    // plan §0.3 Uyanış: Passkey → Sign in with Apple, Social → Google.
    expect(PROVIDER_OF).toEqual({ passkey: 'APPLE', 'social-apple': 'APPLE', 'social-google': 'GOOGLE' })
  })

  it('K4 every refusal code the web names is one the server throws on this path', async () => {
    const src = show('src/features/sk-cuzdan/cuzdan.service.ts') + show('src/features/user/guest.service.ts') + show('src/features/user/user.mapper.ts') + show('src/core/types/error.ts')
    const { LINK_CODES } = await auth()
    expect([...LINK_CODES].sort()).toEqual(['ACCOUNT_LINK_REQUIRED', 'ACCOUNT_REQUIRED', 'AGE_REQUIREMENT_NOT_MET', 'BIRTH_DATE_REQUIRED', 'EMAIL_PROOF_REQUIRED', 'EMAIL_TAKEN', 'PROVIDER_PROOF_REQUIRED'])
    for (const code of LINK_CODES) expect(src, code).toContain(code)
  })
})

describe('A · sign-in behaviour (Firebase faked)', () => {
  it('A1 no VITE_FIREBASE_* → unconfigured: no app, no request, no session; the guest entry says so', async () => {
    const m = await auth()
    expect(m.firebaseConfig()).toBeNull()
    m.startAuth()
    expect(m.useAuth.getState().status).toBe('unconfigured')
    expect(await m.ensureGuestSession()).toEqual({ ok: false, reason: 'unconfigured' })
    expect(await m.linkProvider('social-google')).toEqual({ ok: false, reason: 'unconfigured' })
    expect(fb.initializeApp).not.toHaveBeenCalled()
    expect(fb.signInAnonymously).not.toHaveBeenCalled()
    expect(calls).toEqual([])
    expect((await session()).getSession()).toBeNull()
  })

  it('A2 three of four values is still unconfigured (a half config is not a config)', async () => {
    configure({ VITE_FIREBASE_API_KEY: 'k', VITE_FIREBASE_AUTH_DOMAIN: 'd', VITE_FIREBASE_PROJECT_ID: 'p' })
    const m = await auth()
    expect(m.firebaseConfig()).toBeNull()
    expect(m.authStatus()).toBe('unconfigured')
  })

  it('A3 strike press without a user: signInAnonymously once, then POST /users/guest { platform: "WEB" } with the token — no birth date; the codename becomes the handle', async () => {
    configure()
    answers = { '/users/guest': GUEST_OK }
    fb.signInAnonymously.mockImplementation(async () => {
      fb.currentUser = user('anon-1')
      return { user: fb.currentUser }
    })
    const m = await auth()
    m.startAuth()
    expect(m.useAuth.getState().status).toBe('signed-out')
    const r = await m.ensureGuestSession()
    expect(r).toEqual({ ok: true })
    expect(fb.signInAnonymously).toHaveBeenCalledTimes(1)
    expect(server()).toHaveLength(1)
    expect(server()[0]).toMatchObject({ url: '/users/guest', method: 'POST', body: { platform: 'WEB' } })
    expect(Object.keys(server()[0]!.body as object)).toEqual(['platform'])
    expect(server()[0]!.headers.Authorization).toBe('Bearer tok')
    const s = (await session()).getSession()
    expect(s?.uid).toBe('anon-1')
    expect(s?.handle).toBe('quiet_ledger')
    expect(m.useAuth.getState().status).toBe('guest')
  })

  it('A4 a signed-in user presses again: no second anonymous sign-in, the idempotent 200 is ok too', async () => {
    configure()
    fb.currentUser = user('anon-1')
    answers = { '/users/guest': { status: 200, body: GUEST_OK.body } }
    const m = await auth()
    m.startAuth()
    expect(await m.ensureGuestSession()).toEqual({ ok: true })
    expect(fb.signInAnonymously).not.toHaveBeenCalled()
    expect(server().map((c) => c.url)).toEqual(['/users/guest'])
  })

  it('A5 the server keeps the guest door shut (403 GUEST_DISABLED, or 404) → closed; no answer → offline; nothing is made up', async () => {
    configure()
    fb.currentUser = user('anon-1')
    const m = await auth()
    m.startAuth()
    answers = { '/users/guest': { status: 403, body: { status: 'error', message: 'Guest entry is not available', code: 'GUEST_DISABLED' } } }
    expect(await m.ensureGuestSession()).toEqual({ ok: false, reason: 'closed' })
    answers = { '/users/guest': { status: 404, body: { status: 'error', message: 'not found' } } }
    expect(await m.ensureGuestSession()).toEqual({ ok: false, reason: 'closed' })
    answers = { '/users/guest': null }
    expect(await m.ensureGuestSession()).toEqual({ ok: false, reason: 'offline' })
    answers = { '/users/guest': { status: 429, body: { status: 'error', message: 'Too many', code: 'RATE_LIMITED' } } }
    expect(await m.ensureGuestSession()).toEqual({ ok: false, reason: 'refused' })
    // The Firebase session stands (the player is signed in); the handle stays empty (no server row).
    expect((await session()).getSession()?.uid).toBe('anon-1')
    expect((await session()).getSession()?.handle).toBeUndefined()
  })

  it('A6 onAuthStateChanged drives the session: a user → session with the live token (forceRefresh passed through); null → signed out', async () => {
    configure()
    fb.currentUser = user('u-1', false, ['google.com'])
    answers = { '/users/u-1': { status: 200, body: { data: { id: 'u-1', username: 'ember_line', roles: ['USER'] } } } }
    const m = await auth()
    m.startAuth()
    const s = (await session()).getSession()
    expect(s?.uid).toBe('u-1')
    expect(await s!.token(true)).toBe('tok')
    expect(fb.currentUser.getIdToken).toHaveBeenCalledWith(true)
    expect(m.useAuth.getState().status).toBe('account')
    const sess = await session()
    await vi.waitFor(() => expect(sess.getSession()?.handle).toBe('ember_line'))
    fb.currentUser = null
    for (const l of fb.listeners) l(null)
    expect((await session()).getSession()).toBeNull()
    expect(m.useAuth.getState().status).toBe('signed-out')
  })

  it('A7 Google: linkWithPopup with google.com, a FRESH token, then POST /sk/wallet/link { provider: "GOOGLE" } → connected, not switched', async () => {
    configure()
    fb.currentUser = user('anon-1')
    answers = { '/sk/wallet/link': WALLET_OK, '/sk/wallet': { status: 200, body: WALLET_OK.body }, '/sk/forge/items': { status: 404 }, '/sk/packs': { status: 404 } }
    const m = await auth()
    m.startAuth()
    fb.linkWithPopup.mockImplementation(async () => {
      fb.currentUser = user('anon-1', false, ['google.com'])
      return { user: fb.currentUser }
    })
    const r = await m.linkProvider('social-google')
    expect(r).toMatchObject({ ok: true, switched: false, provider: 'GOOGLE' })
    expect(fb.linkWithPopup).toHaveBeenCalledTimes(1)
    expect((fb.linkWithPopup.mock.calls[0] as unknown[])[1]).toMatchObject({ providerId: 'google.com' })
    const link = calls.find((c) => c.url === '/sk/wallet/link')
    expect(link).toMatchObject({ method: 'POST', body: { provider: 'GOOGLE' }, headers: { Authorization: 'Bearer tok' } })
    expect(Object.keys(link!.body as object)).toEqual(['provider'])
    expect(fb.currentUser!.getIdToken).toHaveBeenCalledWith(true)
    expect(m.useAuth.getState().status).toBe('account')
    // The wallet is read again from the server after a connection (store/sunucu/ekonomi accountLinked).
    expect(calls.some((c) => c.url === '/sk/wallet' && c.method === 'GET')).toBe(true)
  })

  it('A8 Passkey → Sign in with Apple (apple.com, scopes email + name) and social-apple → Apple; a birth date travels in the body when given', async () => {
    configure()
    fb.currentUser = user('anon-1')
    answers = { '/sk/wallet/link': { ...WALLET_OK, body: { ...WALLET_OK.body, provider: 'APPLE' } }, '/sk/wallet': { status: 200, body: WALLET_OK.body } }
    const m = await auth()
    m.startAuth()
    fb.linkWithPopup.mockImplementation(async () => ({ user: fb.currentUser }))
    expect(await m.linkProvider('passkey', '2000-01-02')).toMatchObject({ ok: true, provider: 'APPLE' })
    const provider = (fb.linkWithPopup.mock.calls[0] as unknown[])[1] as { providerId: string; scopes: string[] }
    expect(provider.providerId).toBe('apple.com')
    expect(provider.scopes).toEqual(['email', 'name'])
    expect(calls.find((c) => c.url === '/sk/wallet/link')?.body).toEqual({ provider: 'APPLE', birthDate: '2000-01-02' })
    calls.length = 0
    expect(await m.linkProvider('social-apple')).toMatchObject({ ok: true, provider: 'APPLE' })
    expect(((fb.linkWithPopup.mock.calls[1] as unknown[])[1] as { providerId: string }).providerId).toBe('apple.com')
  })

  it('A9 the identity already belongs to another account → sign in to that account (§8 G), connected there, switched: true', async () => {
    configure()
    fb.currentUser = user('anon-1')
    answers = { '/sk/wallet/link': { status: 200, body: { ...WALLET_OK.body, created: false } }, '/sk/wallet': { status: 200, body: WALLET_OK.body } }
    const m = await auth()
    m.startAuth()
    fb.linkWithPopup.mockRejectedValue({ code: 'auth/credential-already-in-use' })
    fb.credentialFromError.mockReturnValue({ providerId: 'google.com' })
    fb.signInWithCredential.mockImplementation(async () => {
      fb.currentUser = user('u-9', false, ['google.com'])
      return { user: fb.currentUser }
    })
    const r = await m.linkProvider('social-google')
    expect(r).toMatchObject({ ok: true, switched: true, provider: 'GOOGLE' })
    expect(fb.signInWithCredential).toHaveBeenCalledTimes(1)
    expect((await session()).getSession()?.uid).toBe('u-9')
    expect(calls.find((c) => c.url === '/sk/wallet/link')?.headers.Authorization).toBe('Bearer tok')
  })

  it('A10 the same error without a usable credential → identityTaken (nothing is switched, nothing is written)', async () => {
    configure()
    fb.currentUser = user('anon-1')
    const m = await auth()
    m.startAuth()
    fb.linkWithPopup.mockRejectedValue({ code: 'auth/email-already-in-use' })
    fb.credentialFromError.mockReturnValue(null)
    expect(await m.linkProvider('social-google')).toEqual({ ok: false, reason: 'identityTaken' })
    expect(fb.signInWithCredential).not.toHaveBeenCalled()
    expect(server()).toEqual([])
  })

  it('A11 Firebase failures read as iOS reads them: closed pop-up → cancelled · blocked → popupBlocked · network → unreachable · provider off in the console → closed', async () => {
    configure()
    fb.currentUser = user('anon-1')
    const m = await auth()
    m.startAuth()
    for (const [code, reason] of [
      ['auth/popup-closed-by-user', 'cancelled'],
      ['auth/cancelled-popup-request', 'cancelled'],
      ['auth/user-cancelled', 'cancelled'],
      ['auth/popup-blocked', 'popupBlocked'],
      ['auth/network-request-failed', 'unreachable'],
      ['auth/operation-not-allowed', 'closed'],
      ['auth/internal-error', 'unreachable'],
    ] as const) {
      fb.linkWithPopup.mockRejectedValueOnce({ code })
      expect(await m.linkProvider('social-google'), code).toEqual({ ok: false, reason })
    }
    expect(server()).toEqual([])
  })

  it('A12 server refusals, one reason each (SKCuzdanHatasi.sinifla): proof · emailTaken · birthDate · underage · closed · unreachable', async () => {
    configure()
    fb.currentUser = user('anon-1')
    const m = await auth()
    m.startAuth()
    fb.linkWithPopup.mockImplementation(async () => ({ user: fb.currentUser }))
    const refusal = (status: number, code?: string) => ({ status, body: { status: 'error', message: 'no', ...(code ? { code } : {}) } })
    for (const [answer, reason] of [
      [refusal(403, 'PROVIDER_PROOF_REQUIRED'), 'proof'],
      [refusal(403, 'EMAIL_PROOF_REQUIRED'), 'proof'],
      [refusal(409, 'EMAIL_TAKEN'), 'emailTaken'],
      [refusal(400, 'BIRTH_DATE_REQUIRED'), 'birthDate'],
      [refusal(400, 'VALIDATION_ERROR'), 'birthDate'],
      [refusal(403, 'AGE_REQUIREMENT_NOT_MET'), 'underage'],
      [refusal(409, 'ACCOUNT_REQUIRED'), 'closed'],
      [refusal(403, 'ACCOUNT_LINK_REQUIRED'), 'closed'],
      [refusal(404), 'closed'],
      [refusal(401), 'closed'],
      [refusal(500), 'unreachable'],
      [null, 'unreachable'],
    ] as const) {
      answers = { '/sk/wallet/link': answer }
      expect(await m.linkProvider('social-google'), JSON.stringify(answer)).toEqual({ ok: false, reason })
    }
    expect(m.useAuth.getState().status).toBe('guest')
  })

  it('A13 configured but nobody signed in → linking says signed-out and touches nothing (the sheet opens the guest first)', async () => {
    configure()
    const m = await auth()
    m.startAuth()
    expect(await m.linkProvider('social-google')).toEqual({ ok: false, reason: 'signed-out' })
    expect(fb.linkWithPopup).not.toHaveBeenCalled()
    expect(calls).toEqual([])
  })
})

describe('R · surfaces: the sheet, the config, the catalogs, the untouched files', () => {
  it('R1 session.ts: setSessionHandle fills the handle without waking the session listeners (stores would reset)', async () => {
    const s = await session()
    let woken = 0
    const stop = s.subscribeSession(() => void (woken += 1))
    s.setSession({ uid: 'u', token: async () => 't' })
    expect(woken).toBe(1)
    s.setSessionHandle('ember_line')
    expect(woken).toBe(1)
    expect(s.getSession()?.handle).toBe('ember_line')
    expect(s.useSession.getState()).toEqual({ uid: 'u', handle: 'ember_line' })
    s.setSession(null)
    expect(s.useSession.getState()).toEqual({ uid: null, handle: null })
    stop()
  })

  it('R2 the sheet connects through api/auth (guest first, then Apple or Google); the in-game tiles sit behind WALLET_TILES, born closed', async () => {
    const sheet = read('src/components/wallet/WalletSheet.tsx')
    expect(sheet).toContain("from '../../api/auth'")
    expect(sheet).toMatch(/ensureGuestSession\(\)/)
    expect(sheet).toMatch(/linkProvider\(/)
    expect(sheet).toContain("const ACCOUNT_OPTIONS: readonly LinkKind[] = ['passkey', 'social-google']")
    expect(sheet).toContain('WALLET_TILES')
    const config = read('src/api/config.ts')
    expect(config).toContain("export const WALLET_TILES: boolean = import.meta.env?.VITE_SK_WALLET_TILES === 'on'")
    const { WALLET_TILES } = await import('../src/api/config')
    expect(WALLET_TILES).toBe(false)
    expect(read('src/main.tsx')).toContain('startAuth()')
  })

  it('R3 .env.example carries the four names and no value; git does not ignore it', () => {
    expect(existsSync(join(ROOT, '.env.example'))).toBe(true)
    const env = read('.env.example')
    for (const name of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']) expect(env).toMatch(new RegExp(`^${name}=$`, 'm'))
    expect(env).not.toMatch(/^VITE_FIREBASE_\w+=\S/m)
    expect(read('.gitignore')).toMatch(/^!\.env\.example$/m)
    // `git check-ignore -q` exits 1 when the path is NOT ignored.
    expect(spawnSync('git', ['-C', ROOT, 'check-ignore', '-q', '.env.example']).status).toBe(1)
  })

  it('R4 catalogs: the new lines are the iOS canon in EN, TR is written (not pending) and in the unapproved ledger (KARAR 81); live language', () => {
    const en = json<Record<string, string>>('src/i18n/en/wallet.json')
    const tr = json<Record<string, string>>('src/i18n/tr/wallet.json')
    const FRESH = ['error.birthDate', 'error.underage', 'error.popup', 'linked.switched', 'linked.continue', 'confirm.birthDate', 'confirm.birthDate.note', 'script.server', 'confirm.account.body', 'sheet.description.account']
    const canon: Record<string, [string, string]> = {
      'closed.build': ["Sign-in isn't set up on this build.", 'Giriş bu sürümde kurulu değil.'],
      'closed.server': ['Account linking is closed right now.', 'Hesap bağlama şu an kapalı.'],
      'sheet.apple': ['Sign in with Apple', 'Apple ile giriş yap'],
      'sheet.google': ['Continue with Google', 'Google ile devam et'],
      'sheet.account.note': ['Your gold, keyboard and results stay on this account — on every device.', "Gold'un, klavyen ve sonuçların bu hesapta kalır — her cihazda."],
      'error.cancelled': ['Sign-in was cancelled.', 'Giriş iptal edildi.'],
      'error.identityTaken': ['That Apple or Google identity already belongs to another account.', 'Bu Apple ya da Google kimliği başka bir hesaba ait.'],
      'error.proof': ["The server couldn't verify that identity yet.", 'Sunucu bu kimliği henüz doğrulayamadı.'],
      'error.emailTaken': ['This e-mail already belongs to another account.', 'Bu e-posta başka bir hesaba ait.'],
      'error.unreachable': ["Couldn't reach the game server.", 'Oyun sunucusuna ulaşılamadı.'],
    }
    for (const [key, [e, t]] of Object.entries(canon)) {
      expect(en[key], `en ${key}`).toBe(e)
      expect(tr[key], `tr ${key}`).toBe(t)
    }
    for (const key of FRESH) {
      expect(typeof en[key], `en ${key}`).toBe('string')
      expect(typeof tr[key], `tr ${key}`).toBe('string')
    }
    const ledger = ledgerAsWritten()
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    for (const key of [...Object.keys(canon), ...FRESH]) {
      expect(ledger.wallet, `ledger ${key}`).toContain(key)
      expect(pending.wallet ?? [], `pending ${key}`).not.toContain(key)
    }
    for (const key of [...Object.keys(canon), ...FRESH]) expect(`${en[key]} ${tr[key]}`, key).not.toMatch(/offline|çevrimdışı|simulat|simüle|stale|bayat|demo\b/i)
  })

  it('R5 Blok 151 files are untouched on this branch (StrikeStage, LeaderboardSlide, api/strike, sk-core field)', () => {
    // Blok 151 landed on top (7c4596c → w-strike-sunucu): the claim is about this slice's own commits, its tip 7c4596c.
    const changed = execFileSync('git', ['-C', ROOT, 'diff', '--name-only', '5bff048', '7c4596c', '--', 'src/screens/onboarding/StrikeStage.tsx', 'src/screens/onboarding/LeaderboardSlide.tsx', 'src/api/strike.ts', 'packages/sk-core/src/rules/field.ts'], { encoding: 'utf8' })
    expect(changed.trim()).toBe('')
  })
})
