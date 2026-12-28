import { cpus } from 'node:os'
import { defineConfig } from '@playwright/test'
import { BUILD_URL, DEV_URL } from './src/app'

/** A file for each run, which `pnpm summary` reads the newest of. Listing the cases is no run. */
const results = `report/runs/${new Date().toISOString().replaceAll(':', '-')}.json`
const isRun = !process.argv.includes('--list')

/**
 * Two projects. `record` reads the dev firewall through the dev server
 * (`pnpm exec vite --host localhost --port 5174` in apps/frontend) and saves
 * its answers. `fuzz` replays them with faults, against the build
 * (`pnpm build:app`) and without a server, or against the dev server when
 * `E2E_BASE_URL` names one.
 */
export default defineConfig({
  testDir: 'src',
  outputDir: 'test-results',
  fullyParallel: true,
  // A case is a browser page that mostly waits: more than one per core does not pay.
  workers: Number(process.env.E2E_WORKERS ?? Math.max(2, cpus().length - 4)),
  timeout: 90_000,
  reporter: isRun ? [['list'], ['json', { outputFile: results }]] : 'list',
  use: {
    // Without one, a control that cannot be used takes the whole case's time.
    actionTimeout: 10_000,
    baseURL: DEV_URL ?? BUILD_URL,
    serviceWorkers: 'block',
    ignoreHTTPSErrors: true,
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.E2E_CHROMIUM ?? '/usr/bin/chromium' },
    // Tracing every case doubles the run: on request, for the cases under study.
    trace: process.env.E2E_TRACE ? 'retain-on-failure' : 'off',
  },
  projects: [
    {
      name: 'inventory',
      testMatch: 'inventory.ts',
      workers: 1,
      use: { baseURL: DEV_URL ?? 'https://localhost:5174' },
    },
    {
      name: 'record',
      testMatch: 'record.ts',
      workers: 1,
      use: { baseURL: DEV_URL ?? 'https://localhost:5174' },
    },
    { name: 'fuzz', testMatch: 'matrix.spec.ts' },
    {
      name: 'writes',
      testMatch: [
        'writes.spec.ts',
        'pending.spec.ts',
        'toggles.spec.ts',
        'removals.spec.ts',
        'services.spec.ts',
      ],
    },
    {
      name: 'courses',
      testMatch: ['reboot.spec.ts', 'firmware.spec.ts', 'outage.spec.ts', 'timing.spec.ts'],
    },
  ],
})
