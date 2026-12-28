import { expect, type Page, type TestInfo } from '@playwright/test'
import type { FaultKind, ReplayApi } from './api'
import { known } from './known'
import type { Violation } from './oracles'
import { settle, shown } from './page'
import { overlay } from './session'

/** How a write fails. */
export const APPLY_FAULTS: FaultKind[] = [
  'http500',
  'denied',
  'payload',
  'noAnswer',
  'outage',
  'refused',
  'rejected',
]
/**
 * Waits for what a failed write leaves on the page. An outage is ended for it:
 * what the form says, it says once the overlay has gone.
 */
export async function failed(page: Page, api: ReplayApi, kind: FaultKind, violations: Violation[]) {
  if (kind !== 'outage') return settle(page, api)
  await overlay(page)
  if ((await shown(page)).outage === null)
    violations.push({ oracle: 'an outage shows the overlay', detail: 'no overlay' })
  api.fault = null
  await expect
    .poll(async () => (await shown(page)).outage, { timeout: 20_000 })
    .toBeNull()
    .catch(() => undefined)
  return settle(page, api)
}

/** What a case was about, besides what it found. */
export interface Report {
  name: string
  kind: string
  field?: string
  saves?: string[]
}

export async function report(testInfo: TestInfo, about: Report, found: Violation[]) {
  // What the design accepts is reported, and fails nothing.
  const accepted = found.filter((violation) => known(violation, about.name))
  const violations = found.filter((violation) => !accepted.includes(violation))
  await testInfo.attach('violations', {
    body: JSON.stringify({ ...about, violations, accepted }, null, 1),
    contentType: 'application/json',
  })
  expect(violations).toEqual([])
}
