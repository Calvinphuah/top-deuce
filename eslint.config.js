import js from '@eslint/js'
import pluginCypress from 'eslint-plugin-cypress'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      '**/dist',
      '**/node_modules',
      '**/coverage',
      'docs',
      '.superpowers',
      'cypress/screenshots',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ['client/src/**/*.{ts,tsx}'],
    ...reactHooks.configs.flat.recommended,
  },
  {
    files: ['cypress/**/*.ts'],
    extends: [pluginCypress.configs.recommended],
    rules: { 'cypress/require-data-selectors': 'error' },
  },
)
