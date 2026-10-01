// Lint: only the i18n guard for now (WEB-MIMARI-NOTU §5.2).
// `i18next/no-literal-string` is a warning until M4, then an error: every string the
// player reads moves into src/i18n catalogs, slice by slice (W2 D1..D4, E).
import tseslint from 'typescript-eslint'
import i18next from 'eslint-plugin-i18next'

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'src/presenter/**'] },
  {
    files: ['src/**/*.{ts,tsx}', 'packages/sk-core/src/**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': ['warn', { mode: 'jsx-only' }],
    },
  },
)
