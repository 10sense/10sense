import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
  plugins: [vue(), vuetify({ autoImport: true })],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('../../packages/shared', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    include: ['src/**/__tests__/**/*.spec.ts'],
    // Vuetify's components import their CSS, which Vite has to process.
    server: { deps: { inline: ['vuetify'] } },
    // Workers share one process; jsdom still gives each spec file its own window.
    pool: 'threads',
    // Mounting a drawer or dialog in jsdom takes seconds on a busy machine (every worker running,
    // coverage on). The timeout only catches a hung test: the default 5 s failed passing ones.
    testTimeout: 30_000,
    experimental: {
      // Keeps transformed modules on disk between runs, so a rerun only
      // transforms what changed. Keyed on file content and the Vite config;
      // `vitest --clearCache` drops it if a run ever looks stale.
      fsModuleCache: true,
    },
    // `pnpm test:coverage`. Every source file is listed, so one no spec loads shows as 0%.
    // `@shared` lies outside this app and is not measured.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,vue}'],
      exclude: [
        'src/**/__tests__/**',
        'src/tests/**',
        'src/**/*.d.ts',
        'src/main.ts',
        'src/dev/main.ts',
      ],
      // `json-summary` (coverage-summary.json) feeds the summary and badge in coverage.yml.
      reporter: ['text-summary', 'html', 'json-summary'],
      // A failing test still leaves a report: it takes a full run to make one.
      reportOnFailure: true,
    },
  },
})
