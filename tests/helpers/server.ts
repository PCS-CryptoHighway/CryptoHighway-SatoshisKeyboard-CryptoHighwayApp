import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Web Blok 160 (w-taban-160): what a Server mirror test says when it cannot agree with the Server it read.
// The web mirrors one Server commit (src/content/info/source.json, written by scripts/info-tr-al.ts). The tests read
// the Server at SK_SERVER_REF (default origin/sk); when that ref does not hold the mirrored commit yet, a red is the
// Server not merged, not the web gone wrong — the note says so and how to measure the web now. Claims are unchanged.
const source = JSON.parse(readFileSync(join(import.meta.dirname, '../../src/content/info/source.json'), 'utf8')) as { server: { commit: string } }
export const SERVER_PIN = source.server.commit

const git = (dir: string, args: string[]) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()

/** '' when `ref` holds the mirrored commit (a red there is the web's); else one sentence naming the unmerged ref. */
export function serverNote(dir: string, ref: string): string {
  try {
    const sha = git(dir, ['rev-parse', '--short=8', `${ref}^{commit}`])
    try {
      git(dir, ['merge-base', '--is-ancestor', SERVER_PIN, ref])
      return ''
    } catch {
      return `Server ${ref} (${sha}) does not hold ${SERVER_PIN.slice(0, 8)}, the commit the web mirrors: that Server line is not merged into ${ref} yet, so this red closes when it is. Measure the web now with SK_SERVER_DIR=../Server-166 SK_SERVER_REF=${SERVER_PIN.slice(0, 8)}.`
    }
  } catch {
    return `Server ref ${ref} not found in ${dir}.`
  }
}

/** A Server checkout to read: false only when none was asked for (CI: not measured, skipped). A path given in
 *  SK_SERVER_DIR that is not a checkout throws: its Server checks would otherwise skip and the run would look green. */
export function serverPresent(dir: string): boolean {
  if (existsSync(join(dir, '.git'))) return true
  const given = process.env.SK_SERVER_DIR
  if (given && resolve(given) === resolve(dir)) throw new Error(`SK_SERVER_DIR=${given} is not a Server checkout (no .git): its Server checks would be skipped, not measured.`)
  return false
}
