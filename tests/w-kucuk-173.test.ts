// Web Blok 173 (w-kucuk-173): three small corrections found after Blok 169.
//   C  KARAR 88 — one role, one word: the account CTA says "Connect account" (Blok 160 D1; M0 167, iOS 171). The
//      last "Connect a wallet …" line lived in the local store's pack refusal (store.ts openPack), a string no screen
//      draws today (Packs runs on the server) but that would surface the old word the day it is read. Same role,
//      same words as the 24 gate lines: "Connect your account to …".
//   T  ⓘ forge.trial (both meanings of "trial" in the Quantum Reforge) had no ⓘ button anywhere on the web — the only
//      Forge page with no caller. It now sits on the keyboard list's heading in the Forge picker whenever that list
//      holds a trial keyboard (the row that carries the TRIAL badge and "can't be reforged"). The page reads the
//      server's own line (ors:engel.trial); no local trial is started from it. The same sweep found ⓘ forge.nft with no
//      caller either; it stays so on purpose: its live rows read the local NFT design prices and this browser's
//      balances (tests/demo-zincir CHAIN_INFO_IDS, KARAR 75 a) — it opens when the server serves those rows.
//   F  KARAR 3 — 0.1 % per fill (SK_FEE_BPS 10, Blok 161). sk-core's own tests still built a BTC market at the
//      prototype's 6 bps; they now read the game's table (MARKET_BY_ID), so no fee number is written twice.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n } from '../src/i18n'
import type { ForgeItems, SkKeyboard } from '../src/api/ekonomi'
import { ItemPicker } from '../src/screens/forge/ItemPicker'
import { useGame } from '../src/store/store'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

afterAll(() => void i18n.changeLanguage('en'))

// ── C ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('C · the account CTA role says "account", never "wallet" (KARAR 88)', () => {
  it('C1 no source line asks to "connect a wallet"', () => {
    expect(read('src/store/store.ts')).not.toMatch(/connect a wallet/i)
  })

  it('C2 the local pack refusal speaks like the gate lines', () => {
    const r = useGame.getState().openPack({ packId: 'cosmetic', currency: 'gold', gift: false, now: 0 })
    expect(r).toEqual({ status: 'blocked', reason: 'Connect your account to open packs.' })
  })
})

// ── T ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

const keyboard = (over: Partial<SkKeyboard>): SkKeyboard => ({ id: 'k1', tier: 'paragon', plus: 0, leverage: 2, trialEndsAt: null, status: 'ACTIVE', lost: false, lostToKeeperNo: null, ...over }) as SkKeyboard
const picker = (keyboards: SkKeyboard[]) => renderToStaticMarkup(createElement(ItemPicker, { items: { masters: [], keyboards } as unknown as ForgeItems }))

describe('T · ⓘ forge.trial has a button in the Forge', () => {
  it('T1 a list holding a trial keyboard carries ⓘ forge.trial', async () => {
    for (const lang of ['en', 'tr']) {
      await i18n.changeLanguage(lang)
      expect(picker([keyboard({ trialEndsAt: 'ends' })]), lang).toContain('data-info-id="forge.trial"')
    }
  })

  it('T2 a list with no trial keyboard does not', () => {
    expect(picker([keyboard({})])).not.toContain('data-info-id="forge.trial"')
    expect(picker([])).not.toContain('data-info-id="forge.trial"')
  })

  it('T3 the ⓘ is not nested in the row button (one button per control)', () => {
    const html = picker([keyboard({ trialEndsAt: 'ends' })])
    expect(html).not.toMatch(/<button[^>]*>(?:(?!<\/button>).)*<button/s)
  })

  it('T5 ⓘ forge.nft stays shut (local NFT rows; demo-zincir CHAIN_INFO_IDS)', () => {
    expect(picker([keyboard({ trialEndsAt: 'ends' })])).not.toContain('data-info-id="forge.nft"')
  })

  it('T4 every Forge ⓘ page but the chain one has a caller in the web source', () => {
    const pages = Object.keys(JSON.parse(read('src/content/info/structure.json')) as Record<string, unknown>).filter((p) => p.startsWith('forge.') && p !== 'forge.nft')
    const src = ['Forge.tsx', 'forge/ItemPicker.tsx', 'forge/Recipe.tsx', 'forge/Anvil.tsx', 'forge/Fairness.tsx', 'forge/ForgeLog.tsx', 'Inventory.tsx'].map((f) => read(`src/screens/${f}`)).join('\n')
    expect(pages.filter((p) => !src.includes(`"${p}"`))).toEqual([])
  })
})

// ── F ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('F · sk-core tests read the game fee table (KARAR 3)', () => {
  it('F1 no market fixture writes its own fee number', () => {
    for (const f of ['packages/sk-core/tests/perps.test.ts', 'packages/sk-core/tests/trade-log.test.ts']) {
      expect(read(f), f).not.toMatch(/(open|close)FeeBps:\s*\d/)
    }
  })
})
