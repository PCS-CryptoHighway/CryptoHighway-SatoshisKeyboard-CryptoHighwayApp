import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { ServerLine } from '../src/screens/forge/ServerLine'
import { serverNote, serverPresent } from './helpers/server'

// Web Blok 239 (w-hal-239) · DERSLER KARAR 93: "not connected" is two states, each with one approved sentence.
//   O  The server does not answer → account:server.offline = the Server catalogue's m3:durum.offline, byte for byte
//      (read from the Server file, never a copy here). The longer explanation stays in the ⓘ (terminal.feed.how.1).
//   A  The server answers but there is no player (no session · 401) → the account sentence
//      (account:server.accountRequired), never OFFLINE and never "isn't signed in"; server.signedOut keeps its key with
//      the same words, so Coins, Packs and the Anvil (which read that key) say it too.
//   B  BTC Fall's header OFFLINE badge was the account state: now a status line under the title, only while signed out,
//      with the account sentence.
const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = (rel: string) => JSON.parse(read(rel)) as Record<string, string>
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const show = (p: string) => execFileSync('git', ['-C', SERVER, 'show', `${REF}:${p}`], { encoding: 'utf8' })
const LANGS = ['en', 'tr'] as const
const line = (failure: Parameters<typeof ServerLine>[0]['failure']) => renderToStaticMarkup(createElement(ServerLine, { failure }))

afterEach(() => setLang('en'))

describe('Web Blok 239 · KARAR 93 two states of "not connected"', () => {
  it.skipIf(!PRESENT)('O: the offline line is the Server catalogue m3:durum.offline, read from the Server file', () => {
    const note = serverNote(SERVER, REF)
    for (const lang of LANGS) {
      const catalogue = JSON.parse(show(`src/content/sk/i18n/${lang}/m3.json`)) as Record<string, string>
      expect(catalogue['durum.offline'], `${note} ${lang}`).toBeTruthy()
      expect(json(`src/i18n/${lang}/account.json`)['server.offline'], `${note} ${lang}`).toBe(catalogue['durum.offline'])
      setLang(lang)
      expect(line({ reason: 'offline' } as never)).toContain(catalogue['durum.offline'])
    }
  })

  it('A: a signed-out answer says the account sentence: OFFLINE 0, "isn\'t signed in" 0', () => {
    for (const lang of LANGS) {
      const account = json(`src/i18n/${lang}/account.json`)
      expect(account['server.signedOut'], lang).toBe(account['server.accountRequired'])
      setLang(lang)
      const html = line({ reason: 'signed-out' } as never)
      expect(html, lang).toContain(account['server.accountRequired'])
      expect(html, lang).not.toMatch(/OFFLINE|ÇEVRİMDIŞI|BAĞLI DEĞİL|isn.t signed in|oturum açmamış/i)
      expect(html, lang).toContain('data-server-state="signed-out"')
      expect(html, lang).not.toContain('text-ember')
    }
  })

  it('A: the forge ServerLine names the account key on its signed-out branch', () => {
    expect(read('src/screens/forge/ServerLine.tsx')).toMatch(/isAccountFailure\(failure\)\) return <AccountGate line=\{t\('server\.accountRequired'\)\}/)
  })

  it('B: BTC Fall draws its account badge only while signed out, with the account sentence', () => {
    for (const lang of LANGS) {
      expect(json(`src/i18n/${lang}/btcfall.json`)['status.offline'], lang).toBe(json(`src/i18n/${lang}/account.json`)['server.accountRequired'])
    }
    expect(read('src/games/btcfall/BtcFall.tsx')).toMatch(/\{!signedIn && \(\s*\/\/[^\n]*\n\s*<AccountGate line=\{t\('status\.offline'\)\} title=\{t\('status\.offlineNote'\)\}/)
  })
})
