import { defineConfig } from 'vitest/config'

// The rule vectors. The crowd generators answer here (KARAR 21: rules stay under test; every build turns them off).
export default defineConfig({
  define: { __SK_SIM_CROWD__: 'true' },
  test: {
    name: 'sk-core',
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['../../tests/setup/saat.ts', 'tests/setup/i18n.ts'],
  },
})
