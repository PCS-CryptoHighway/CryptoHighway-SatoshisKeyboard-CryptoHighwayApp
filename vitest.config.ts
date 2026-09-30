import { defineConfig } from 'vitest/config'

// Two runs of the same code (KARAR 21, src/sim/crowd.ts):
//   rules   — the crowd generators answer, so their rules stay under test.
//   product — the generators are off exactly as in a build; nothing generated may reach a player.
const PRODUCT = ['tests/crowd-*.test.ts']

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['tests/setup/i18n.ts'],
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
    ],
  },
})
