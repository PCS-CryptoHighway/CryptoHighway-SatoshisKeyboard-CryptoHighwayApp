import { defineConfig } from 'vitest/config'
import { SK_CORE_ALIAS } from '../../../../scripts/sk-core-alias'

// The Blok 576 live measurement alone (canli.test.ts); never part of `npm test`.
export default defineConfig({
  root: new URL('../../../../', import.meta.url).pathname,
  resolve: { alias: SK_CORE_ALIAS },
  test: { environment: 'node', include: ['karne/web/w-son-islem-576/olcum/*.test.ts'] },
})
