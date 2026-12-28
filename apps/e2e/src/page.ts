import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import type { ReplayApi } from './api'

interface Catalog {
  common: Record<'cancel' | 'proceed', string>
  errors: {
    cause: Record<
      'failed' | 'forbidden' | 'in_use' | 'no_answer' | 'unexpected' | 'unreachable',
      string
    >
  }
  settings: {
    backup: {
      backups: {
        restore: {
          submit: string
          confirm: Record<'title' | 'proceed', string>
          errors: Record<'run' | 'unconfirmed', string>
          fields: { file: { label: string } }
          result: { rebooting: string }
        }
      }
    }
    updates: {
      job: {
        output: string
        status: Record<'starting' | 'running' | 'rebooting' | 'done', string>
        errors: Record<
          | 'interrupted'
          | 'lost'
          | 'not_started'
          | 'other_job'
          | 'result_unknown'
          | 'start'
          | 'status',
          string
        >
        titles: { update: string }
      }
      status: {
        check: string
        actions: Record<'update_to' | 'upgrade_to', string>
        confirm: { title: string }
      }
      audit: {
        run: string
        actions: Record<'cleanup' | 'connection' | 'health' | 'security', string>
      }
      packages: {
        actions: Record<'lock' | 'unlock' | 'reinstall', string> & {
          reinstall_confirm: { proceed: string }
        }
      }
      plugins: {
        actions: Record<'install' | 'uninstall', string>
        conflicts: Record<'resolve' | 'reset', string> &
          Record<'resolve_confirm' | 'reset_confirm', { proceed: string }>
      }
    }
    common: { not_applied: Record<'text' | 'apply', string> }
  }
  power: Record<'halt' | 'reboot', Record<'button' | 'title' | 'progress' | 'error', string>>
  app: {
    form: { discard: { title: string } }
    service_control: { label: string; errors: Record<'not_running' | 'still_running', string> }
    pending: Record<'title' | 'done', string>
    connection: {
      title: string
      restarting: string
      cause: Record<'gateway' | 'offline' | 'timeout' | 'unreachable', string>
    }
  }
}

/** The app's own English texts, which the oracles look for. */
const catalog = JSON.parse(
  readFileSync(
    join(import.meta.dirname, '../../../packages/shared/i18n/locales/app/en.json'),
    'utf8'
  )
) as Catalog

export const TEXT = {
  failed: (status: number) => catalog.errors.cause.failed.replace('{status}', String(status)),
  forbidden: catalog.errors.cause.forbidden,
  noAnswer: catalog.errors.cause.no_answer,
  unexpected: catalog.errors.cause.unexpected,
  /** Of a write that got no answer: it is not sent again to find out more. */
  unreachable: catalog.errors.cause.unreachable,
  /** Of a removal: something else refers to the record. */
  inUse: catalog.errors.cause.in_use,
  /** Of a service that did not do what it was told. */
  notRunning: catalog.app.service_control.errors.not_running,
  stillRunning: catalog.app.service_control.errors.still_running,
  /** Of settings that were saved while applying them failed, and the button for another try. */
  notApplied: catalog.settings.common.not_applied.text,
  applyAgain: catalog.settings.common.not_applied.apply,
  /** The pending changes button, and what it says once they are applied. */
  pending: catalog.app.pending.title,
  applied: catalog.app.pending.done,
  cancel: catalog.common.cancel,
  proceed: catalog.common.proceed,
  /** What it asks before unsaved edits are thrown away. */
  discard: catalog.app.form.discard.title,
  power: catalog.power,
  restore: catalog.settings.backup.backups.restore,
  updates: catalog.settings.updates,
  outageRestarting: catalog.app.connection.restarting,
  outageTitle: catalog.app.connection.title,
  outageUnreachable: catalog.app.connection.cause.unreachable,
  outageCause: catalog.app.connection.cause,
}

/** What a notice of a failed load says of its cause, whatever the status. */
export const CAUSES = [
  catalog.errors.cause.failed.split('{status}')[0]!,
  TEXT.forbidden,
  TEXT.noAnswer,
  TEXT.unexpected,
]

/** What the page shows of the states the oracles are about. */
export interface Shown {
  /** Error notices, by their text. Not the outage dialog's. */
  alerts: string[]
  /** Those of `alerts` that are errors by their colour, whatever they say; not a form's. */
  errors: string[]
  /** Toasts, by their text. */
  toasts: string[]
  /** The outage dialog's text, or null without one. */
  outage: string | null
  /** What still shows as loading or busy. */
  busy: string[]
}

/**
 * Vuetify's class names where no role or ARIA state tells the same: a
 * skeleton, a button's spinner, the snackbar.
 */
export function shown(page: Page): Promise<Shown> {
  return page.evaluate(() => {
    const visible = (element: Element) => {
      const box = element.getBoundingClientRect()
      return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== 'hidden'
    }
    const text = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim()
    const all = (selector: string) => [...document.querySelectorAll(selector)].filter(visible)
    const dialog = all('.connection-dialog [role=alert]')[0]
    const busy = [
      ...all('[aria-busy=true]').map(() => 'aria-busy'),
      // Without the boilerplate of a load that failed (BarChart): it stands still.
      ...all('.v-skeleton-loader:not(.v-skeleton-loader--boilerplate)').map(() => 'skeleton'),
      ...all('.v-btn--loading').map((button) => `button: ${text(button)}`),
      ...all('[role=status] .v-progress-circular').map(() => 'loading notice'),
      // A table that loads, and any other progress bar but the outage dialog's. One
      // with a value is a meter (the alias tables' fill), not a wait. Nor is the
      // spinner where a log scrolls on to older entries: it stands there while
      // there are more, and the table's aria-busy tells when they load.
      ...all('[role=progressbar]:not([aria-valuenow])')
        .filter(
          (bar) =>
            !bar.closest('.connection-dialog, .v-btn, .v-infinite-scroll__side, [aria-hidden=true]')
        )
        .map((bar) => `progress bar in ${bar.parentElement?.className ?? '?'}`),
    ]
    const notices = [
      ...all('.v-alert[role=alert]'),
      ...all('[role=alert]').filter((alert) => alert.querySelector('.v-alert')),
      ...all('p.text-error[id$="-error"]'),
    ]
    return {
      // As src/tests/shownErrors.ts: a field's message is an alert too, but not a notice.
      // A notice is the alert itself, or sits in one (FirmwareJobPanel, ActionError);
      // a switch that could not read its state says so in a line under it (EnableSwitch).
      alerts: notices.map(text),
      // Not a form's own requirement (a gateway group needs a tier), red from the start.
      errors: notices
        .filter(
          (notice) =>
            !notice.closest('form') &&
            notice.matches('.text-error, .bg-error, :has(.text-error, .bg-error)')
        )
        .map(text),
      toasts: all('.v-snackbar__wrapper').map(text),
      outage: dialog ? text(dialog) : null,
      busy,
    }
  })
}

/**
 * A service's buttons by the page's title are there, and all are disabled: how
 * they tell that its status could not be read (ServiceControls, on purpose
 * without a notice).
 */
export const serviceUnknown = (page: Page) =>
  page.evaluate((label) => {
    const buttons = [
      ...document.querySelectorAll<HTMLButtonElement>(`[role=group][aria-label="${label}"] button`),
    ]
    return buttons.length > 0 && buttons.every((button) => button.disabled)
  }, catalog.app.service_control.label)

/** How long no request may run for the page to count as settled (ms). */
const QUIET = 500

/**
 * Waits until the app has stopped asking and shows nothing as loading. Returns
 * what is still busy after `timeout`, which is none when it settled.
 */
export async function settle(page: Page, api: ReplayApi, timeout = 12_000): Promise<string[]> {
  const until = Date.now() + timeout
  let busy: string[] = []
  while (Date.now() < until) {
    await page.waitForTimeout(100)
    if (!api.idle(QUIET)) {
      busy = ['requests under way']
      continue
    }
    // With many cases at once the page can be behind: what it still has to run may ask again.
    await page.evaluate(
      () => new Promise((resolve) => requestIdleCallback(() => resolve(null), { timeout: 2000 }))
    )
    if (!api.idle(QUIET)) continue
    busy = (await shown(page)).busy
    if (busy.length === 0) return []
  }
  return busy
}

/**
 * Goes to `path` inside the running app, as Back and Forward do: its stores
 * keep what they loaded before.
 */
export async function visit(page: Page, path: string) {
  const content = () => document.querySelector('main')?.textContent
  const before = await page.evaluate(content)
  await page.evaluate((to) => {
    history.pushState(history.state, '', to)
    window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }))
  }, path)
  // The route's view is loaded lazily: until it shows, nothing is asked and nothing is busy.
  await page.waitForFunction((was) => document.querySelector('main')?.textContent !== was, before, {
    timeout: 10_000,
  })
}

/**
 * The page's snapshot, once it is `expected` or has had time for it: with many
 * cases at once a button that fades out (the log's "new entries") can be in it.
 */
export async function settledSnapshot(page: Page, expected: string): Promise<string> {
  const until = Date.now() + 3000
  let is = await snapshot(page)
  while (is !== expected && Date.now() < until) {
    await page.waitForTimeout(250)
    is = await snapshot(page)
  }
  return is
}

/**
 * The page as assistive technology reads it: what a recovered page is compared
 * with. Without the time the dashboard was last updated at: the browser's clock.
 */
export const snapshot = async (page: Page) =>
  (await page.locator('body').ariaSnapshot()).replace(/Last updated [^\n"]*/g, 'Last updated')
