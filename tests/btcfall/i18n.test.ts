import { afterEach, describe, expect, it } from 'vitest'
import { audit } from '../../scripts/lib/tr-denetim'
import { POWERS } from '../../src/games/btcfall/rules'
import { i18n, resources, t } from '../../src/i18n'
import pendingFile from '../../src/i18n/tr-pending.json'

const EN = resources.en.btcfall ?? {}
const TR = resources.tr.btcfall ?? {}
const PENDING = (pendingFile as Record<string, string[]>).btcfall ?? []

describe('btcfall catalog (i18next)', () => {
  afterEach(() => {
    void i18n.changeLanguage('en')
  })

  it('names every power', () => {
    for (const p of POWERS) {
      expect(EN).toHaveProperty([`powers.${p.id}`])
      expect(EN).toHaveProperty([`powers.${p.id}.what`])
    }
  })

  it('fills parameters and leaves unknown keys visible', () => {
    expect(t('btcfall:hud.tier', { n: 4 })).toBe('TIER 4')
    expect(t('btcfall:no.such.key')).toBe('no.such.key')
  })

  it('reads approved Turkish and falls back to English for pending keys', () => {
    void i18n.changeLanguage('tr')
    expect(t('btcfall:start.button')).toBe('BAŞLA')
    // Not signed in is the account sentence, not OFFLINE (Web Blok 239, DERSLER KARAR 93).
    expect(t('btcfall:status.offline')).toBe('Önce hesabını Apple ya da Google ile bağla.')
    // Any key still pending falls back to English (the list shrinks as Turkish is approved).
    for (const key of PENDING) expect(t(`btcfall:${key}`), key).toBe(EN[key])
    expect(t('btcfall:over.title')).toBe(TR['over.title'] ?? EN['over.title'])
  })

  it('every Turkish line passes the numbers, structure and negation audit', () => {
    expect(Object.keys(TR).length).toBeGreaterThan(0)
    for (const [key, tr] of Object.entries(TR)) expect(audit(EN[key]!, tr), key).toEqual({ ok: true })
  })

  it('the audit refuses a line that loses a number, a placeholder or a negation', () => {
    expect(audit('Ledger does not hold ({{reason}}).', 'Defter tutuyor ({{reason}}).').ok).toBe(false)
    expect(audit('TIER {{n}}', 'KADEME').ok).toBe(false)
    expect(audit('frame p95 {{ms}} ms', 'kare p99 {{ms}} ms').ok).toBe(false)
    expect(audit('START', 'Başla').ok).toBe(false)
    expect(audit('No runs yet.', 'Henüz koşu yok.').ok).toBe(true)
  })

  it('never names a coin brand in copy (the logo is the identity)', () => {
    const text = [...Object.values(EN), ...Object.values(TR)].join(' ')
    expect(text).not.toMatch(/\b(bitcoin|doge|dogecoin|ether|ethereum|solana|tether|ripple|pepe|neo)\b/i)
  })
})
