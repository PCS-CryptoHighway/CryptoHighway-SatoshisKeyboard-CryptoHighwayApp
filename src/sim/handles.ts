import type { Rng } from '../core/rng'
import { SIM_CROWD } from './crowd'

const ADJECTIVES = [
  'amber', 'cold', 'quiet', 'hot', 'dark', 'lucky', 'silent', 'rapid', 'iron', 'neon', 'deep', 'static', 'velvet',
  'solar', 'lunar', 'rusty', 'sharp', 'hollow', 'bright', 'sleepy', 'wired', 'feral', 'frosty', 'golden', 'cosmic',
]
const NOUNS = [
  'ghost', 'wallet', 'keycap', 'whale', 'miner', 'forge', 'signal', 'cipher', 'block', 'shrimp', 'node', 'spark', 'ember',
  'oracle', 'tape', 'candle', 'hodler', 'sniper', 'ledger', 'switch', 'spacebar', 'anvil', 'comet', 'hash', 'owl',
]

export function makeHandle(rng: Rng, taken?: Set<string>): string {
  for (let i = 0; i < 6; i++) {
    const handle = `@${rng.pick(ADJECTIVES)}_${rng.pick(NOUNS)}`
    if (!taken?.has(handle)) {
      taken?.add(handle)
      return handle
    }
  }
  const handle = `@${rng.pick(ADJECTIVES)}_${rng.pick(NOUNS)}${rng.int(2, 999)}`
  taken?.add(handle)
  return handle
}

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

// Looks like a Solana address; belongs to no one.
export function demoAddress(rng: Rng): string {
  let s = ''
  for (let i = 0; i < 44; i++) s += BASE58[rng.int(0, BASE58.length - 1)]
  return s
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`
}

// Crowd lines after a First Strike. KARAR 21: empty outside the test runner, so no build carries a made-up voice.
export const CHAT_AFTER_WIN: readonly string[] = SIM_CROWD ? ['gm, nice strike', 'clean entry', 'LFG', 'that combo tho', 'welcome to the tape'] : []
export const CHAT_AFTER_LOSS: readonly string[] = SIM_CROWD ? ['gm', 'unlucky, run it back', 'the market humbles everyone', 'revenge arc loading'] : []
