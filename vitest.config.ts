import { defineConfig } from 'vitest/config'
import { SK_CORE_ALIAS } from './scripts/sk-core-alias'

// Two runs of the same code (KARAR 21, @ch/sk-core rules/crowd.ts):
//   rules   — the crowd generators answer, so their rules stay under test.
//   product — the generators are off exactly as in a build; nothing generated may reach a player.
const PRODUCT = ['tests/crowd-*.test.ts']

export default defineConfig({
  resolve: { alias: SK_CORE_ALIAS },
  test: {
    environment: 'node',
    setupFiles: ['tests/setup/saat.ts', 'tests/setup/i18n.ts'],
    projects: [
      {
        extends: true,
        define: { __SK_SIM_CROWD__: 'true' },
        test: { name: 'rules', include: ['tests/**/*.test.ts'], exclude: PRODUCT },
      },
      {
        extends: true,
        define: { __SK_SIM_CROWD__: 'false' },
        test: { name: 'product', include: PRODUCT },
      },
      // @ch/sk-core's rule vectors (its own config), so `npm test` and CI keep running every vector.
      'packages/sk-core',
    ],
  },
})
