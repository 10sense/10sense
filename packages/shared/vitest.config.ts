import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { environment: 'node', include: ['i18n/**/__tests__/**/*.spec.ts'] },
})
