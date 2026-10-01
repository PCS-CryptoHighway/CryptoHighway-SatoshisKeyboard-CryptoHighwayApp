# @ch/sk-core

Satoshi's Keyboard's shared core: the game rules, their configuration, the message type the rules speak, every
theme's raw colours and the platform ports. One source for the web app (this repo) and React Native
(`RN/`, step A-6). Born in W-A1 (`WEB-MIMARI-NOTU.md`, `ANDROID-MIMARI-NOTU.md` §3.1).

| Path | What | From (web, before W-A1) |
|---|---|---|
| `rules/*` | 38 pure rule modules: keyboard, perps, forge, packs, dice, arcade, arena, lfa, merge-fall, launchpad, manip-market, trade-log, trial, agent… | `src/sim/*` (moved whole, byte for byte) · `rules/candles` = the `Candle` shape and `applyTick` from `src/sim/candles.ts` |
| `core/*` | `rng`, `sha256`, `format` | `src/core/*` |
| `config/*` | `arcade-markets`, `demo-params`, `forge`, `markets`, `modules`, `onboarding-beats`, `scenes`, `embed` (the RN shell's user agent and bridge name) | `src/config/*`; `embed` from `src/core/embed.ts` |
| `content/msg` | `Msg`, `msg()`, `renderMsg()`: rules hand over `{ key, params }`, the client translates | `src/i18n/msg.ts` (pure part) |
| `theme/*` | `ThemeId`, `PALETTES` (`ch` = site tokens, `amber` = prototype), `alpha()`, `TIER_COLORS_BY_THEME` | `src/theme/{theme,palette,tiers}.ts` (data only; which theme a page wears stays in the client) |
| `ports` | `Storage · Clock · Audio · Haptics · Toast · Scheduler · Analytics` interfaces, each shaped after the code that does the job today | new |
| `tests/` | 152 of the 180 prototype vectors (18 files) | `tests/*` |

Import by subpath: `import { quote } from '@ch/sk-core/rules/perps'`. There is no root barrel (two rule modules may
export the same name).

## Not in the package yet (and why)

| What | Where it stays | Why · when |
|---|---|---|
| 28 of the 180 vectors | web `tests/`: `cutoff` 9 · `m6`–`m9` one each (4) · `m9-store` 5 · `trial` 4 · `info` 5 · `core` 1 (clock) | they test `src/store/*` (cutoff record, the zustand store), `src/content/info` and `src/core/clock.ts` — web files owned by the H and K6 slices running in parallel. `buildCutoffRecord` + `presenterTopRanks` + the `CutoffRecord`/`RewardLine` types are pure and belong in `rules/cutoff` (contract §3.1): one move after H merges brings 13 more vectors |
| the game clock | web `src/core/clock.ts` | it takes the server time offset (H). `ports` has `ClockPort` |
| `api/` | — | typed client + WS union come from the Server's Zod schemas (H is writing `src/api/sk.ts` now); the Server's OpenAPI output drifts from its routes (RN A-1 finding) |
| ⓘ content and UI catalogs | web `src/content/info`, `src/i18n` | bound to the web's i18n and store; K6 is changing them. Server is their home (§3.2) |
| the store (zustand) | web `src/store` | moves behind `ports` later; that is when `zustand` becomes a peer |

## Build

```bash
npm run core:build        # from the repo root: tsup (ESM .js + CJS .cjs) + tsc 5.8 (.d.ts) → packages/sk-core/dist
npm run core:typecheck    # TypeScript 5.8 over src + tests
```

- Types come from the package's own TypeScript **5.8.3** (React Native's compiler), not from tsup: tsup sits at the
  workspace root and would pick up the web app's TypeScript 6. `tsconfig.build.json` compiles `src` against React
  Native 0.81's `lib` list and against `src/platform.d.ts` alone, so a DOM or Node API in a rule fails the build.
- `__SK_SIM_CROWD__` is `false` in the build (KARAR 21): every crowd generator returns its empty shape.

## Tests

```bash
npm test                          # root: web projects + this package (vitest project "sk-core")
npm test -w @ch/sk-core           # this package alone
```

The agent rule speaks through the shared `i18next` instance, so its vectors read the English catalog the client
ships: by default the web app's `src/i18n/{en,tr}/*.json` (`tests/setup/i18n.ts`); `SK_I18N_DIR` points elsewhere.

## Web

The web app reads the source, not `dist/`: `tsconfig.json` `paths` and the Vite/Vitest alias
(`scripts/sk-core-alias.ts`) map `@ch/sk-core/*` to `packages/sk-core/src/*`. The web's source guards (KARAR 21
crowd, KARAR 22 brand, theme lint, Turkish-in-source, no exchange host) read `packages/sk-core/src` too.

## React Native (A-6)

Local, before the GitHub Packages release (M8):

```bash
cd CryptoHighwayApp && npm run core:build
cd packages/sk-core && npx yalc publish --private
cd ../../../RN && npx yalc add @ch/sk-core && npm install
```

After a change: `npm run core:build` then `npx yalc push --private` from `packages/sk-core` (updates every app that added
it). `private: true` keeps it off npm; `--private` lets yalc publish it locally. `yalc add` copies the package into
`RN/.yalc` and installs it from there, so Metro needs no extra `watchFolders`; with `yalc link` instead, add
`path.resolve(__dirname, '.yalc')` to `watchFolders` in `metro.config.js`.

Measured with yalc into a scratch consumer (2026-10-01): `require` and `import` of `rules/perps`, `rules/dice`,
`core/sha256`, `config/embed`, `theme/palette` work; a TypeScript 5.8.3 file importing `rules/agent`, `rules/perps`,
`config/markets`, `theme/palette`, `ports`, `content/msg` type-checks with `@react-native/typescript-config@0.81.0`'s
exact options (`moduleResolution: bundler`, `customConditions: ["react-native"]`). With `node16` resolution the
declarations' extensionless relative imports fail; RN does not use it.

What the RN app must provide:

- **`i18next`** (peer, `^25.4.2`; RN has it): initialised before any rule speaks, with the `agent` namespace
  (keys `agent:*`), flat keys (`keySeparator: false`, `nsSeparator: ':'`). The catalog today is the web's
  `src/i18n/{en,tr}/agent.json`.
- **Globals** (`src/platform.d.ts`): `TextEncoder` (Hermes has it) and `crypto.getRandomValues` (Hermes does not:
  `import 'react-native-get-random-values'` first; only `rules/dice` `randomSeedHex` calls it).
- **Ports** (`@ch/sk-core/ports`): MMKV → `StoragePort`, `react-native-audio-api` → `AudioPort`,
  haptic feedback → `HapticsPort`, its toast → `ToastPort`.
- **The embedded web view** (§3.3): user agent `${EMBED_UA}2.0.0` or inject `window[EMBED_BRIDGE]`
  (`config/embed`); the web's `isEmbedded()` reads the same two names.

**KARAR 21 and Metro.** A library keeps its exports, so `dist/` carries the crowd generators' bodies (gated off: they
return empty at run time). `node ../../scripts/crowd-guard.mjs dist` finds 25 of its markers there (2026-10-01). The
web bundle drops them (tree-shaking; `npm run build` → crowd-guard 0 hits). Metro does not tree-shake, so an RN bundle
would carry them dead. Keeping them out of the RN bundle is A-6's measurement and decision.
