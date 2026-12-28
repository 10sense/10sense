import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page } from '@playwright/test'
import { ReplayApi } from './api'
import { DEV_URL, serveBuild } from './app'
import { UNCAUGHT } from './oracles'
import { settle, shown, snapshot } from './page'
import { loadRecording } from './recording'
import { SHELL_ROUTE } from './routes'

/** A page of the app that is answered from the recordings, with what it logged. */
export async function open(page: Page, route: string, ...others: string[]) {
  // The route's own answers first, then the others' for what the route's visit did not ask.
  const api = new ReplayApi([route, ...others, SHELL_ROUTE].map(loadRecording))
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(UNCAUGHT + error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await api.attach(page)
  if (!DEV_URL) await serveBuild(page, () => api.touch())
  await page.goto(SHELL_ROUTE)
  await settle(page, api)
  return { api, errors }
}

/** Waits for the outage overlay, and a moment more for what may show under it. */
export async function overlay(page: Page): Promise<string[]> {
  await expect
    .poll(async () => (await shown(page)).outage, { timeout: 10_000 })
    .not.toBeNull()
    .catch(() => undefined)
  await page.waitForTimeout(500)
  return []
}

/** `alerts` without the page's standing notices, each taken away once. */
export function withoutNotices(alerts: string[], notices: string[]): string[] {
  const left = [...notices]
  return alerts.filter((alert) => {
    const at = left.indexOf(alert)
    if (at < 0) return true
    left.splice(at, 1)
    return false
  })
}

/** Where a case's evidence is kept until the next run: `report/cases/<case>/`. */
export const evidenceOf = (label: string) =>
  join(import.meta.dirname, '..', 'report', 'cases', label.replace(/[^\w.-]+/g, '_'))

/** What the page looks like now, for whoever judges the finding. */
export async function saveEvidence(page: Page, dir: string) {
  mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: join(dir, 'fault.png'), fullPage: true })
  writeFileSync(join(dir, 'fault.aria.yml'), await snapshot(page))
}
