import { fileURLToPath } from 'node:url'

// The web app reads @ch/sk-core from source: `@ch/sk-core/rules/perps` → packages/sk-core/src/rules/perps.ts.
// tsconfig.json "paths" says the same to the type checker. React Native reads the package's build (dist/, README).
export const SK_CORE_ALIAS = [{ find: /^@ch\/sk-core\//, replacement: fileURLToPath(new URL('../packages/sk-core/src/', import.meta.url)) }]
