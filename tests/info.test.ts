import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INFO } from '../src/content/info'
import { INFO_LIVE } from '../src/content/info/live'

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    // Turkish catalogs are the one place Turkish text belongs.
    if (path === join('src', 'i18n', 'tr')) return []
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(tsx?|css)$/.test(name) ? [path] : []
  })
}

const SOURCES = sourceFiles('src').map((file) => ({ file, text: readFileSync(file, 'utf8') }))

describe('info sheets', () => {
  it('every entry has every section filled', () => {
    for (const [id, entry] of Object.entries(INFO)) {
      expect(entry.title.trim(), id).not.toBe('')
      expect(entry.what.trim(), id).not.toBe('')
      expect(entry.how.length, id).toBeGreaterThan(0)
      expect(entry.connects.product.trim(), id).not.toBe('')
      expect(entry.connects.prototype.trim(), id).not.toBe('')
      expect(entry.decisionRef.trim(), id).not.toBe('')
    }
  })

  it('every entry says whether it lives on-chain, off-chain or both', () => {
    for (const [id, entry] of Object.entries(INFO)) expect(['on-chain', 'off-chain', 'both'], id).toContain(entry.chain)
  })

  it('live values belong to real sheets', () => {
    expect(Object.keys(INFO_LIVE).length).toBeGreaterThan(100)
    for (const id of Object.keys(INFO_LIVE)) expect(Object.keys(INFO), id).toContain(id)
  })

  it('every i on screen opens a sheet', () => {
    const used = new Set<string>()
    for (const { text } of SOURCES) {
      for (const m of text.matchAll(/<Info\s+id="([^"]+)"/g)) used.add(m[1]!)
      for (const m of text.matchAll(/useLongPressInfo\(\s*'([^']+)'/g)) used.add(m[1]!)
    }
    expect(used.size).toBeGreaterThan(0)
    for (const id of used) expect(Object.keys(INFO), id).toContain(id)
  })
})

describe('interface language', () => {
  it('has no Turkish characters in the source', () => {
    for (const { file, text } of SOURCES) expect(text, file).not.toMatch(/[çğıöşüÇĞİÖŞÜ]/)
  })
})
