import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import { defineConfig } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  {
    // The multiselect is imported code (see its LICENSE).
    ignores: ['dist/**', 'coverage/**', 'src/features/app/components/multiselect/**',
      // Branch-only migration tooling, deleted before the merge.
      'scripts/codemods/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  pluginVue.configs['flat/essential'],
  {
    files: ['**/*.{js,ts,vue}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { tsconfigRootDir: import.meta.dirname },
    },
  },
  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: tseslint.parser } } },
  { files: ['**/*.{ts,vue}'], rules: { 'no-undef': 'off' } },
  // Vuetify's data tables name their cell slots `item.<key>`, which reads as a modifier.
  { files: ['**/*.vue'], rules: { 'vue/valid-v-slot': ['error', { allowModifiers: true }] } },
  {
    // Every user-facing string lives in the catalog (CLAUDE.md, i18n). The
    // mockups are out of scope until their sections become real.
    files: ['src/**/*.vue'],
    ignores: ['src/features/mock/**'],
    rules: {
      'vue/no-bare-strings-in-template': [
        'error',
        {
          allowlist: [
            '(',
            ')',
            ',',
            '.',
            '&',
            '+',
            '-',
            '=',
            '*',
            '/',
            '#',
            '%',
            '!',
            '?',
            ':',
            '[',
            ']',
            '{',
            '}',
            '<',
            '>',
            '·',
            '•',
            '—',
            '–',
            '|',
            '\u00d7',
            '\u2026',
          ],
          attributes: {
            '/.+/': [
              'title',
              'aria-label',
              'aria-placeholder',
              'aria-roledescription',
              'placeholder',
              'label',
              'alt',
            ],
          },
          directives: ['v-text'],
        },
      ],
    },
  },
])
