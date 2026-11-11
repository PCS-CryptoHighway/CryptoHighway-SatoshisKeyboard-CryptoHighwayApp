import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'
import { ledgerAsWritten } from './helpers/tr-onay'

// w-taban-160 (Web Blok 160) · (B) D1: the sheet the top bar and the offer card open links an ACCOUNT (Apple / Google
// through the game server, Blok 152), not a wallet; the words say so — one role, one word, EN + TR.
// Dayanak (KARAR 16): the name says the job (Strategic Marketing · FULL GMB + SEO PROJECT WALKTHROUGH (2026) ·
// 02-ALTYAZI.md 446–453); a label that does not say what is behind it confuses (COPY DOMINATION CALL # 11 · Home Page
// Design · 02-ALTYAZI.md [2850–2880 sn]); one role one word across surfaces (KARAR 57, 88); the canon is the ⓘ title
// `info:wallet.connect.title` = iOS `uyanis.cuzdan.baslik` "Connect your account" / "Hesabını bağla" and the approved
// gate line "Connect your account with Apple or Google first." / "Önce hesabını Apple ya da Google ile bağla.".
//   B1 the connect gate: every "Connect a wallet to …" line says "your account", EN + TR (the 24-line role)
//   B2 the call to action: the top bar and the offer card say the same "Connect account"; the hint names it as shown
//   B3 the sheet's own words in account mode: title = the ⓘ title, the group header = the ⓘ it opens; the wallet words
//      (title, description, "New to crypto", passkey, social note) only with WALLET_TILES
//   B4 the passkey confirmation is read again, only behind WALLET_TILES (no dead key)
//   B5 sweep: no EN "connect a wallet", no TR "cüzdan bağla" left in any catalog
//   B6 the rewritten TR lines are in the unapproved ledger (KARAR 81), none pending; live language

const ROOT = resolve(import.meta.dirname, '..')
const read = (f: string) => readFileSync(join(ROOT, f), 'utf8')
const json = <T,>(f: string) => JSON.parse(read(f)) as T
const en = (ns: string, k: string) => resources.en[ns]?.[k]
const tr = (ns: string, k: string) => resources.tr[ns]?.[k]

export const GATE: Record<string, [string, string]> = {
  'arcadeScreen:desk.connect': ['Connect your account to play.', 'Oynamak için hesabını bağla.'],
  'arena:duel.error.noWallet': ['Connect your account to duel', 'Düello için hesabını bağla'],
  'arena:royale.error.noWallet': ['Connect your account to join', 'Katılmak için hesabını bağla'],
  'community:vote.connect': ['Connect your account to vote.', 'Oy vermek için hesabını bağla.'],
  'eventsScreen:list.connect': ['Connect your account to buy.', 'Almak için hesabını bağla.'],
  'forge:noWallet': ['Connect your account to get your Standard keyboard and your Quantum Reforge Master.', "Standard klavyeni ve Quantum Reforge Master'ını almak için hesabını bağla."],
  'forge:picker.master.noWallet': ['Connect your account to get your Master.', "Master'ını almak için hesabını bağla."],
  'inventory:noWallet': ['Connect your account to see your items.', 'Eşyalarını görmek için hesabını bağla.'],
  'launch:error.noWallet': ['Connect your account to launch', 'Lansman için hesabını bağla'],
  'launch:form.connect': ['Connect your account to launch', 'Lansman için hesabını bağla'],
  'launch:buy.connect': ['Connect your account to trade', 'İşlem için hesabını bağla'],
  'lfk:focus.error.noWallet': ['Connect your account to start a session', 'Seans başlatmak için hesabını bağla'],
  'lfk:focus.connectToStart': ['Connect your account to start', 'Başlamak için hesabını bağla'],
  'manipulation:ticket.connect': ['Connect your account to trade', 'İşlem için hesabını bağla'],
  'packs:noWallet': ['Connect your account to open packs.', 'Paket açmak için hesabını bağla.'],
  'social:chat.connect': ['Connect your account to chat', 'Sohbet için hesabını bağla'],
  'terminalScreen:board.connect': ['Connect your account to appear on the board.', 'Tabloda görünmek için hesabını bağla.'],
  'terminalScreen:ranked.connect': ['Connect your account to compete for KEYS.', 'KEYS için yarışmak istiyorsan hesabını bağla.'],
  'terminalScreen:order.noKeyboard': ['No keyboard equipped. Connect your account to get your Standard keyboard, or play the first minute for a trial Paragon.', "Kuşanılı klavye yok. Standard klavyeni almak için hesabını bağla ya da deneme Paragon'u için ilk dakikayı oyna."],
  'terminalScreen:dock.noKeyboard': ['No keyboard yet. Connect your account to get your Standard keyboard.', 'Henüz klavye yok. Standard klavyeni almak için hesabını bağla.'],
  'agent:balance.noWallet': ["Connect your account and I'll count for you.", 'Hesabını bağla, senin için sayayım.'],
  'agent:quests.noWallet': ['Connect your account and your quests appear.', 'Hesabını bağla, görevlerin görünsün.'],
  'account:wallet.none': ['No account connected', 'Bağlı hesap yok'],
  'liveAccount:starter.waiting': ['waiting for a connected account', 'bağlı hesap bekleniyor'],
}
const CTA: [string, string] = ['Connect account', 'Hesabı bağla']
const split = (id: string) => id.split(':') as [string, string]

describe('w-d1-baglama · the connect role says "account", EN + TR', () => {
  it('B1 the connect gate: every line says "your account" (EN + TR)', () => {
    for (const [id, [e, t]] of Object.entries(GATE)) {
      const [ns, k] = split(id)
      expect(en(ns, k), `en ${id}`).toBe(e)
      expect(tr(ns, k), `tr ${id}`).toBe(t)
    }
  })

  it('B2 the call to action: top bar = offer card = "Connect account"; the hint names it as shown', () => {
    expect([en('appbar', 'connect'), tr('appbar', 'connect')]).toEqual(CTA)
    expect([en('wallet', 'offer.connect'), tr('wallet', 'offer.connect')]).toEqual(CTA)
    // X117 (Reader 11-11, KARAR 132): `account:wallet.connectHint` çizilmiyordu (çağıran 0) ve silindi; ipucunun çizilen eşi
    // `account:profile.connectHint` (Profile.tsx) aynı CTA'yı anar — o satır kendi pininde.
  })

  it('B3 the sheet in account mode: title = the ⓘ title, group header = the ⓘ it opens; wallet words only with tiles', async () => {
    const m = (await import('../src/components/wallet/WalletSheet')) as unknown as { sheetCopy?: (tiles: boolean) => { title: string; description: string; group: string } }
    expect(typeof m.sheetCopy).toBe('function')
    expect(m.sheetCopy!(false)).toEqual({ title: 'wallet:sheet.title.account', description: 'wallet:sheet.description.account', group: 'info:wallet.passkey.title' })
    expect(m.sheetCopy!(true)).toEqual({ title: 'wallet:sheet.title', description: 'wallet:sheet.description', group: 'wallet:sheet.newToCrypto' })
    for (const lang of ['en', 'tr'] as const) expect(resources[lang].wallet!['sheet.title.account'], lang).toBe(resources[lang].info!['wallet.connect.title'])
    const sheet = read('src/components/wallet/WalletSheet.tsx')
    expect(sheet).toMatch(/const copy = sheetCopy\(WALLET_TILES\)/)
    expect(sheet).not.toMatch(/t\('wallet:sheet\.(title|description|newToCrypto)'\)/)
  })

  it('B4 the passkey confirmation is read again, only behind WALLET_TILES', async () => {
    const m = (await import('../src/components/wallet/WalletSheet')) as unknown as { confirmCopy?: (kind: string, tile: boolean) => { lines: string[]; yes: string } }
    expect(typeof m.confirmCopy).toBe('function')
    expect(m.confirmCopy!('passkey', true)).toEqual({ lines: ['wallet:confirm.passkey.body', 'wallet:confirm.passkey.note'], yes: 'wallet:confirm.yesPasskey' })
    // Account mode: Passkey is Sign in with Apple (plan §0.3 Uyanış); never the passkey words.
    expect(m.confirmCopy!('passkey', false).lines).toEqual(['wallet:confirm.account.body'])
    expect(m.confirmCopy!('social-google', false).yes).toBe('wallet:confirm.yesUse')
    const sheet = read('src/components/wallet/WalletSheet.tsx')
    // The passkey tile sits in the same WALLET_TILES block as the social tiles.
    expect(sheet).toMatch(/\{WALLET_TILES && \([\s\S]{0,400}?wallet:sheet\.passkey'[\s\S]{0,600}?'social-x'/)
    expect(sheet).toMatch(/t\('wallet:sheet\.passkey\.note'\)/)
  })

  it('B5 sweep: no EN "connect a wallet", no TR "cüzdan bağla" in any catalog', () => {
    const hits: string[] = []
    for (const [lang, re] of [['en', /connect (a |your )?wallet|waiting for a wallet|no wallet connected/i], ['tr', /cüzdan(ı)? bağla(?!ntı)|bağlı cüzdan|cüzdan bekleniyor/i]] as const)
      for (const [ns, cat] of Object.entries(resources[lang])) for (const [k, v] of Object.entries(cat)) if (typeof v === 'string' && re.test(v)) hits.push(`${lang} ${ns}:${k}: ${v}`)
    expect(hits).toEqual([])
  })

  it('B6 the rewritten TR lines are in the unapproved ledger, none pending; live language', () => {
    const ledger = ledgerAsWritten()
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    const ids = [...Object.keys(GATE), 'appbar:connect', 'wallet:offer.connect', 'wallet:sheet.title.account']
    for (const id of ids) {
      const [ns, k] = split(id)
      expect(ledger[ns] ?? [], `ledger ${id}`).toContain(k)
      expect(pending[ns] ?? [], `pending ${id}`).not.toContain(k)
      expect(`${en(ns, k)} ${tr(ns, k)}`, id).not.toMatch(/offline|çevrimdışı|simulat|simüle|stale|bayat|demo\b/i)
    }
  })
})
