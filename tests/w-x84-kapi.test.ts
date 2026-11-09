import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ServerLine as CommunityLine } from '../src/components/community/ServerLine'
import { ServerLine as GuideLine } from '../src/components/guide/ServerLine'
import { AccountButton, AccountGate, isAccountFailure } from '../src/components/wallet/AccountGate'
import { ServerLine as ForgeLine } from '../src/screens/forge/ServerLine'

// X84 (X76-W B3, B4). The account sentence is the door to the account: one component, one sheet, no new words.
const read = (p: string) => readFileSync(p, 'utf8')
const json = (p: string) => JSON.parse(read(p)) as Record<string, string>
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const SCREENS = walk('src').filter((f) => f.endsWith('.tsx'))
const html = <P extends object>(type: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(type, props))
const CONNECT = json('src/i18n/en/appbar.json').connect!

describe('X84 · B3 · the account door', () => {
  it('the gate is a real button carrying the top bar\'s approved key', () => {
    expect(CONNECT).toBe('Connect account')
    expect(json('src/i18n/tr/appbar.json').connect).toBe('Hesabı bağla')
    const out = html(AccountGate, { line: 'L' })
    expect(out).toMatch(/<button[^>]*data-account-gate/)
    expect(out).toContain(CONNECT)
    expect(out).toContain('L')
  })

  it('every server-line family turns the account failure into the gate, and nothing else', () => {
    const signedOut = { reason: 'signed-out' as const }
    for (const out of [
      html(ForgeLine, { failure: signedOut }),
      html(ForgeLine, { failure: signedOut, accountMissing: true }), // the wallet screen with no session
      html(ForgeLine, { failure: { reason: 'refused' as const, code: 'ACCOUNT_REQUIRED' } }),
      html(GuideLine, { answer: signedOut }),
      html(CommunityLine, { answer: { ok: false, reason: 'signed-out' } }),
    ]) expect(out).toMatch(/data-account-gate/)
    for (const out of [
      html(ForgeLine, { failure: { reason: 'offline' as const } }),
      html(ForgeLine, { failure: { reason: 'closed' as const } }),
      html(ForgeLine, { failure: undefined }),
      html(ForgeLine, { failure: { reason: 'refused' as const, code: 'ACCOUNT_REQUIRED' }, accountMissing: true }),
      html(GuideLine, { answer: { reason: 'offline' as const } }),
      html(CommunityLine, { answer: { ok: false, reason: 'offline' } }),
    ]) expect(out).not.toMatch(/data-account-gate/)
    expect(isAccountFailure(null)).toBe(false)
    expect(isAccountFailure({ reason: 'offline' })).toBe(false)
  })

  it('a screen says it once: the cards under the door are quiet', () => {
    const quietGuide = html(GuideLine, { answer: { reason: 'signed-out' as const }, quiet: true })
    expect(quietGuide).not.toMatch(/data-account-gate/)
    expect(quietGuide).toContain('—')
    expect(html(CommunityLine, { answer: { ok: false, reason: 'signed-out' }, quiet: true })).not.toMatch(/data-account-gate/)
    const count = (f: string, re: RegExp) => read(f).match(re)?.length ?? 0
    expect(count('src/screens/Streak.tsx', /<ServerLine [^>]*\/>/g) - count('src/screens/Streak.tsx', /<ServerLine [^>]* quiet \/>/g)).toBe(1)
    expect(read('src/components/guide/FirstSteps.tsx')).toContain('quiet={full}')
    expect(count('src/screens/Council.tsx', /<ServerLine [^>]*\/>/g) - count('src/screens/Council.tsx', /<ServerLine [^>]* quiet \/>/g)).toBe(1)
  })

  it('the call to action is pressable while signed out', () => {
    const out = html(AccountButton, { className: 'x', children: 'go' })
    expect(out).toMatch(/<button[^>]*data-account-gate/)
    expect(out).not.toMatch(/disabled/)
  })

  it('no connect sentence stays plain text, and no connect button stays disabled', () => {
    for (const f of SCREENS) {
      const src = read(f)
      expect(src, f).not.toMatch(/disabled=\{!wallet(?! \|\| locked)/) // Events' side keys sit above the gate line
      expect(src, f).not.toMatch(/<p[^>]*>\s*(<span>)?\{t\('(server\.signedOut|ranked\.signedOut|list\.connect|invite\.linkRequired|status\.offline|account:server\.(signedOut|accountRequired))'\)\}/)
      expect(src, f).not.toMatch(/\? t\('board\.placing'\) : t\('board\.connect'\)/)
    }
    const sites: [string, string][] = [
      ['src/screens/terminal/OrderPanel.tsx', "line={t('server.signedOut')}"],
      // X108 (C5): one line in the order panel, chosen by whether the first minute's trial is still ahead.
      ['src/screens/terminal/OrderPanel.tsx', 'line={noKeyboardLine}'],
      ['src/screens/terminal/CraftPanel.tsx', "line={t('ranked.signedOut')}"],
      ['src/screens/terminal/BoardPanel.tsx', "line={t('board.connect')}"],
      ['src/screens/terminal/BoardPanel.tsx', "line={t('account:server.signedOut')}"],
      ['src/screens/Leaderboards.tsx', "line={t('account:server.signedOut')}"],
      ['src/screens/Events.tsx', "line={t('list.connect')}"],
      ['src/screens/Invite.tsx', "t('invite.linkRequired')"],
      ['src/games/btcfall/BtcFall.tsx', "line={t('status.offline')}"],
    ]
    for (const [f, s] of sites) expect(read(f), `${f} ${s}`).toContain(s)
    for (const [f, n] of [['src/screens/Manipulation.tsx', 1], ['src/screens/ArenaDuel.tsx', 1], ['src/screens/ArenaRoyale.tsx', 1], ['src/screens/Launch.tsx', 2], ['src/screens/lfa/FocusSession.tsx', 1]] as const) {
      expect(read(f).match(/<AccountButton /g), f).toHaveLength(n)
    }
  })

  it('Arcade says it once: one strip, none per card, none in the panels', () => {
    const src = read('src/screens/Arcade.tsx')
    expect(src.match(/<AccountGate /g)).toHaveLength(1)
    expect(src.match(/<ServerLine /g)).toHaveLength(1) // inside ArcadeLine, which leaves the account failure to the strip
    expect(src).toMatch(/function ArcadeLine[\s\S]{0,220}isAccountFailure\(failure\)\) return <p[^>]*>—<\/p>/)
    expect(src).toMatch(/\[list, entries, board\]\.some\(\(a\) => isAccountFailure\(a\?\.failure\)\)/)
    const card = src.slice(src.indexOf('function PoolCard'), src.indexOf('function SideButton'))
    expect(card).toContain('<ArcadeLine ')
    expect(card).not.toContain('AccountGate')
  })
})

describe('X84 · B4 · VIRTUAL $ on the Arcade price card', () => {
  it('the desk carries the Terminal price card\'s chip, the same approved key', () => {
    const desk = read('src/screens/Arcade.tsx')
    const part = desk.slice(desk.indexOf('function RoundDesk'), desk.indexOf('function JackpotBurst'))
    expect(part).toContain("<Badge>{t('account:game.usd')}</Badge>")
    expect(read('src/screens/Terminal.tsx')).toContain("<Badge>{t('account:game.usd')}</Badge>")
    expect(json('src/i18n/en/account.json')['game.usd']).toBe('VIRTUAL $')
    expect(json('src/i18n/tr/account.json')['game.usd']).toBe('SANAL $')
  })
})
