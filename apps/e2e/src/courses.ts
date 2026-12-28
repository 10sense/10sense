import { expect, type Page } from '@playwright/test'
import type { ReplayApi } from './api'
import type { Violation } from './oracles'

/**
 * Moves the app's clock on by `seconds`, and lets what it asks meanwhile be
 * answered. A poll comes up to a step later than on its own: a wait for many of
 * them needs a wide margin.
 */
export async function pass(
  page: Page,
  api: ReplayApi,
  seconds: number,
  each?: () => Promise<void>
) {
  // Shorter than the pause between two polls.
  for (let left = seconds; left > 0; left -= 2) {
    await page.clock.runFor(Math.min(left, 2) * 1000)
    await expect.poll(() => api.idle(20), { intervals: [10, 20, 40] }).toBe(true)
    await each?.()
  }
}

/** Holds whoever waits for it, until it is opened. */
export class Gate {
  #open!: () => void
  readonly opened = new Promise<void>((resolve) => (this.#open = resolve))
  open() {
    this.#open()
  }
}

/** What a course found, each rule once: a course looks at the page many times. */
export class Findings {
  readonly list: Violation[] = []
  constructor(private readonly about: string) {}

  add(rule: string, detail: unknown) {
    const oracle = `${this.about}: ${rule}`
    if (this.list.some((violation) => violation.oracle === oracle)) return
    this.list.push({ oracle, detail: JSON.stringify(detail) })
  }
}
