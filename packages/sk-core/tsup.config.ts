import { defineConfig } from 'tsup'

// One build for every consumer: ESM + CJS, each module at its own subpath (package.json "exports").
// Types come from TypeScript 5.8 (`tsc -p tsconfig.build.json`, React Native's compiler), not from tsup:
// tsup sits at the workspace root and would pick up the web app's TypeScript 6.
// KARAR 21: the crowd generators answer nothing here, exactly as in the web build (vite.config.ts). A library keeps its
// exports, so their bodies stay in dist/ (gated off); the app bundle that ships drops them (web: scripts/crowd-guard.mjs).
export default defineConfig({
  entry: ['src/**/*.ts', '!src/**/*.d.ts'],
  format: ['esm', 'cjs'],
  dts: false,
  splitting: true,
  treeshake: true,
  clean: true,
  target: 'es2020',
  outDir: 'dist',
  define: { __SK_SIM_CROWD__: 'false' },
})
