// The one request path to the game server: same origin (dev: the Vite proxy), the interface language on every call
// (the server's `resolveLocale` picks the same catalog as iOS), and the player's Firebase ID token on calls that need
// a player. Every answer becomes one honest state; nothing is filled in when the server does not answer.
import { acceptLanguageHeader } from '../i18n/lang'
import { API_BASE, REQUEST_TIMEOUT_MS } from './config'
import { sessionToken } from './session'

export { ACCEPT_LANGUAGE, acceptLanguageHeader } from '../i18n/lang'

//   'signed-out' — the call needs a player and there is no session, or the server refused the token (401)
//   'closed'     — the server has no such surface right now (404: its SK_* flag is off, or the lane has no source)
//   'refused'    — the server understood and said no (another 4xx, with its code)
//   'offline'    — no answer, a timeout, or the server said it cannot answer (5xx)
//   'malformed'  — an answer whose shape is not the contract
export type ApiFailure = 'signed-out' | 'closed' | 'refused' | 'offline' | 'malformed'
// `details`: the server's own detail object on a refusal it explains (e.g. TRIGGER_INVALID `{ field }`), as it sent it.
export type ApiResult<T> = { ok: true; data: T } | { ok: false; reason: ApiFailure; status?: number; code?: string; details?: Record<string, unknown> }

// KARAR 85 (Server Blok 125): a refusal the server marks open to the client may carry the player's sentence in both
// languages, flat in `details` ({ <context>, en, tr }; core/types/error.ts oyuncuHatasi). A screen reads it first, in
// the page language; without both words it keeps its own catalog line (KARAR 83 d: the fallback is never deleted).
export function saidByServer(r: { details?: Record<string, unknown> }, lang: string): string | null {
  const en = r.details?.en
  const tr = r.details?.tr
  if (typeof en !== 'string' || typeof tr !== 'string' || en === '' || tr === '') return null
  return lang.startsWith('tr') ? tr : en
}

// Reads a response body into its contract type, or null when the shape is not the contract.
export type Parse<T> = (body: unknown) => T | null

export type RequestOptions = {
  // Needs a signed-in player: without a session the call is not made at all.
  auth?: boolean
  signal?: AbortSignal
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
}

// `{ data: … }` bodies (most CH endpoints); the SK endpoints answer bare.
export function inData<T>(parse: Parse<T>): Parse<T> {
  return (body) => (body && typeof body === 'object' && 'data' in body ? parse((body as { data: unknown }).data) : null)
}

async function send(path: string, opts: RequestOptions, token: string | null): Promise<Response | null> {
  const timeout = new AbortController()
  const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS)
  const onAbort = () => timeout.abort()
  opts.signal?.addEventListener('abort', onAbort)
  const headers: Record<string, string> = { Accept: 'application/json', ...acceptLanguageHeader(), ...opts.headers }
  if (token) headers.Authorization = `Bearer ${token}`
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  try {
    return await fetch(`${API_BASE}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      signal: timeout.signal,
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    opts.signal?.removeEventListener('abort', onAbort)
  }
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json()
  } catch {
    return undefined
  }
}

// The server's error bodies: `{ status:'error', message, code }` (HttpError) or `{ error, code }` (klines).
function codeOf(body: unknown): string | undefined {
  const code = body && typeof body === 'object' ? (body as { code?: unknown }).code : undefined
  return typeof code === 'string' ? code : undefined
}

function detailsOf(body: unknown): Record<string, unknown> | undefined {
  const d = body && typeof body === 'object' ? (body as { details?: unknown }).details : undefined
  return d && typeof d === 'object' && !Array.isArray(d) ? (d as Record<string, unknown>) : undefined
}

async function settle<T>(res: Response, parse: Parse<T>): Promise<ApiResult<T>> {
  const body = await readJson(res)
  if (res.ok) {
    const data = body === undefined ? null : parse(body)
    return data == null ? { ok: false, reason: 'malformed', status: res.status } : { ok: true, data }
  }
  const failure = { status: res.status, ...(codeOf(body) ? { code: codeOf(body) } : {}), ...(detailsOf(body) ? { details: detailsOf(body) } : {}) }
  if (res.status === 401) return { ok: false, reason: 'signed-out', ...failure }
  if (res.status === 404) return { ok: false, reason: 'closed', ...failure }
  if (res.status >= 500) return { ok: false, reason: 'offline', ...failure }
  return { ok: false, reason: 'refused', ...failure }
}

export async function apiRequest<T>(path: string, parse: Parse<T>, opts: RequestOptions = {}): Promise<ApiResult<T>> {
  let token: string | null = null
  if (opts.auth) {
    token = await sessionToken(false)
    if (!token) return { ok: false, reason: 'signed-out' }
  }
  let res = await send(path, opts, token)
  if (res?.status === 401 && token) {
    // The token ran out between reading it and the call: one fresh token, one more try, then signed out.
    const fresh = await sessionToken(true)
    if (fresh && fresh !== token) res = await send(path, opts, fresh)
  }
  if (!res) return { ok: false, reason: 'offline' }
  return settle(res, parse)
}

export function apiGet<T>(path: string, parse: Parse<T>, opts: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<ApiResult<T>> {
  return apiRequest(path, parse, { ...opts, method: 'GET' })
}

export function apiPost<T>(path: string, body: unknown, parse: Parse<T>, opts: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<ApiResult<T>> {
  return apiRequest(path, parse, { ...opts, method: 'POST', body })
}

export function apiPatch<T>(path: string, body: unknown, parse: Parse<T>, opts: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<ApiResult<T>> {
  return apiRequest(path, parse, { ...opts, method: 'PATCH', body })
}

export function apiPut<T>(path: string, body: unknown, parse: Parse<T>, opts: Omit<RequestOptions, 'method' | 'body'> = {}): Promise<ApiResult<T>> {
  return apiRequest(path, parse, { ...opts, method: 'PUT', body })
}
