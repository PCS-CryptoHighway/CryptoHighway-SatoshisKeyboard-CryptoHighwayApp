import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

// Blok 430-W · DERSLER KARAR 130 (a) client mirror: the market trades +0 only. Server `createStoreItem` refuses a row
// with `level > 0` (`LEVELED_ITEM_NOT_TRADABLE`) and an order reserves only the `level: 0` row. iOS and RN filter
// their "Sell" paths with `level == 0`. The web has no path to the market today (measured 10-23): no listing
// (`POST /store/items`), no item order (`POST /marketplace/deployments`), no market buy/sell. The coin desk
// (`/marketplace/coins/vault/trade`) is the house, not the market. This guard fails the day a market path appears
// without the same `level == 0` filter beside it.

const SRC = join(__dirname, '..', 'src')
const CORE = join(__dirname, '..', 'packages', 'sk-core', 'src')

function files(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...files(p))
    else if (/\.(ts|tsx)$/.test(name)) out.push(p)
  }
  return out
}

// Every server route that puts a player's item on the market (Server `store.item.route.ts`, `market.deployment.route.ts`,
// `market.route.ts`). A read of the book (`/marketplace/snapshot`, `/marketplace/pairs`) is not a sale.
const MARKET_PATHS = [/['"`]\/store\/items/, /['"`]\/marketplace\/deployments/, /['"`]\/market\/(sell|buy|quote)/]
// The same filter iOS and RN use: the row's level is 0 (or absent, which the server reads as 0).
const LEVEL_ZERO = /level\s*(\?\?\s*0\s*)?\)?\s*={2,3}\s*0/

describe('KARAR 130 (a) · web market paths read only +0 rows', () => {
  const sources = [...files(SRC), ...files(CORE)].map((p) => ({ path: relative(join(__dirname, '..'), p), text: readFileSync(p, 'utf8') }))

  it('reads the source (no empty pass)', () => {
    expect(sources.length).toBeGreaterThan(100)
    expect(sources.some((s) => s.text.includes('/marketplace/coins/vault/trade'))).toBe(true)
  })

  it('every file that reaches the market filters level == 0', () => {
    const unguarded = sources.filter((s) => MARKET_PATHS.some((re) => re.test(s.text)) && !LEVEL_ZERO.test(s.text)).map((s) => s.path)
    expect(unguarded).toEqual([])
  })

  it('the filter pattern catches the mirrors iOS and RN ship', () => {
    expect(LEVEL_ZERO.test('(item.level ?? 0) === 0')).toBe(true)
    expect(LEVEL_ZERO.test('item.level == 0')).toBe(true)
    expect(LEVEL_ZERO.test('item.level > 0')).toBe(false)
    expect(MARKET_PATHS.some((re) => re.test("apiPost('/store/items', body)"))).toBe(true)
    expect(MARKET_PATHS.some((re) => re.test("apiGet('/marketplace/snapshot/1')"))).toBe(false)
  })
})
