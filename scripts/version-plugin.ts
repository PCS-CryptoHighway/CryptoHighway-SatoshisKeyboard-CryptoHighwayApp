import { execFileSync } from 'node:child_process'
import type { Plugin } from 'vite'

// Every build names the commit it came from, in three places that must agree:
//   dist/version.json      {sha, builtAt}  the running page polls it to learn a newer build is out
//   <meta name="sk-build">  in index.html   scripts/deploy.sh reads it back from /fun after the swap
//   __SK_BUILD_SHA__        in the bundle   what the running page compares against
// Dev and test builds carry 'dev' and never ask for a reload.

export type BuildVersion = { sha: string; builtAt: string }

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return null
  }
}

// SK_BUILD_SHA wins when set; otherwise the checked-out commit. Uncommitted edits are named, not hidden.
export function buildSha(): string {
  const fromEnv = process.env.SK_BUILD_SHA?.trim()
  if (fromEnv) return fromEnv
  const sha = git(['rev-parse', 'HEAD'])
  if (!sha) return 'unknown'
  return git(['status', '--porcelain']) ? `${sha}-dirty` : sha
}

export function versionFile(): Plugin {
  let version: BuildVersion = { sha: 'dev', builtAt: '' }
  return {
    name: 'sk-version',
    config(_, { command }) {
      if (command === 'build') version = { sha: buildSha(), builtAt: new Date().toISOString() }
      return { define: { __SK_BUILD_SHA__: JSON.stringify(version.sha) } }
    },
    transformIndexHtml: {
      order: 'post',
      handler: () => (version.sha === 'dev' ? [] : [{ tag: 'meta', attrs: { name: 'sk-build', content: version.sha }, injectTo: 'head' }]),
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: `${JSON.stringify(version)}\n` })
    },
  }
}
