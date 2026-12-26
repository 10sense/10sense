import { defineConfig } from '@playwright/test'

/**
 * Two projects: `record` reads the dev firewall through the dev server and
 * saves its answers, `fuzz` replays them with faults. Start the dev server
 * first (`pnpm exec vite --host localhost --port 5174` in apps/frontend).
 */
export default defineConfig({
  testDir: 'src',
  outputDir: 'test-results',
  fullyParallel: true,
  workers: Number(process.env.E2E_WORKERS ?? 4),
  timeout: 90_000,
  reporter: [['list'], ['json', { outputFile: 'report/results.json' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'https://localhost:5174',
    ignoreHTTPSErrors: true,
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.E2E_CHROMIUM ?? '/usr/bin/chromium' },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'record', testMatch: 'record.ts', workers: 1 },
    { name: 'fuzz', testMatch: 'matrix.spec.ts' },
  ],
})
