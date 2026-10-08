// The first-launch notice and the legal pages, as the game server publishes them (iOS `DisclaimerService` · RN
// `uyanis/servis/istemci.ts yasalUyariOku`). GET /app-disclaimer is public: the server answers in the interface
// language (`resolveLocale`, Accept-Language on every call) and says which one it answered in (`locale`), with the
// policy version its text belongs to. /terms and /privacy are the server's own pages (`legal.route.ts`, ?lang=tr).
import { apiGet, inData, type Parse } from './client'
import { API_BASE } from './config'
import type { Lang } from '../i18n/lang'

export type Disclaimer = {
  firstLaunch: { title: string; body: string; acceptLabel: string }
  // The language the server answered in; an older server that did not say so leaves it null.
  locale: Lang | null
  // Grows when the terms change materially (Server `POLICY_VERSION`); null when the server does not send it.
  policyVersion: number | null
}

const str = (v: unknown): string | null => (typeof v === 'string' ? v : null)

export const parseDisclaimer: Parse<Disclaimer> = inData((data) => {
  const d = data as { firstLaunch?: Record<string, unknown>; locale?: unknown; policyVersion?: unknown } | null
  const title = str(d?.firstLaunch?.title)
  const body = str(d?.firstLaunch?.body)
  const acceptLabel = str(d?.firstLaunch?.acceptLabel)
  if (title == null || !body || acceptLabel == null) return null
  const locale = d?.locale === 'tr' || d?.locale === 'en' ? d.locale : null
  const v = d?.policyVersion
  const policyVersion = typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null
  return { firstLaunch: { title, body, acceptLabel }, locale, policyVersion }
})

export const fetchDisclaimer = () => apiGet('/app-disclaimer', parseDisclaimer)

// The published Terms of Use and Privacy Policy pages, in the interface language.
export const legalPageUrl = (page: 'terms' | 'privacy', lang: Lang): string => `${API_BASE}/${page}${lang === 'tr' ? '?lang=tr' : ''}`
