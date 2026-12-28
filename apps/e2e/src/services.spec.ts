import { expect, test, type Page } from '@playwright/test'
import type { FaultKind, ReplayApi } from './api'
import { failed, report } from './cases'
import { pendingOf } from './form'
import { judgeAction, type Violation } from './oracles'
import { settle, shown, TEXT, visit } from './page'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'

/** A page of each service that has the commands by its title, and the list of all of them. */
const PAGES = [
  '/interfaces/hostwatch/settings',
  '/services/captive-portal/zones',
  '/services/dnsmasq/settings',
  '/services/intrusion-detection/settings',
  '/services/kea-dhcpv4/settings',
  '/services/monit/settings',
  '/services/network-time/settings',
  '/services/router-advertisements/interfaces',
  '/services/unbound/settings',
  '/services/status',
]

const COMMANDS = ['start', 'stop', 'restart'] as const
type Command = (typeof COMMANDS)[number]

/**
 * Not `payload` and `rejected`: the answer to a command says nothing of the
 * service, so the app goes by the status it reads next. `dead` is that case: the
 * command is accepted, and the service does not follow.
 */
const FAULTS: (FaultKind | 'dead')[] = [
  'http500',
  'denied',
  'noAnswer',
  'outage',
  'refused',
  'dead',
]

const LABELS: Record<Command, RegExp> = { start: /^Start/, stop: /^Stop/, restart: /^Restart/ }

/** The first service on the page that can be stopped. */
const barOf = (page: Page) =>
  page
    .getByRole('group')
    .filter({ has: page.getByRole('button', { name: LABELS.stop }) })
    .first()

const buttonOf = (page: Page, command: Command) =>
  barOf(page).getByRole('button', { name: LABELS[command] })

/** The button of the state the service is in is no command: it shows the state. */
async function stateOf(page: Page): Promise<string> {
  if ((await barOf(page).count()) === 0) return 'no buttons'
  if ((await buttonOf(page, 'start').getAttribute('aria-disabled')) === 'true') return 'running'
  if ((await buttonOf(page, 'stop').getAttribute('aria-disabled')) === 'true') return 'stopped'
  return 'neither'
}

async function ready(page: Page, route: string, command: Command) {
  const { api, errors } = await open(page, route)
  api.firewall.service = { running: command !== 'start', dead: false }
  await visit(page, route)
  expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
  await expect(buttonOf(page, command), 'harness: no such command').toBeEnabled()
  const { alerts: notices } = await shown(page)
  errors.length = 0
  return { api, errors, notices }
}

async function judgeDone(
  page: Page,
  api: ReplayApi,
  command: Command,
  since: number,
  notices: string[],
  before: string[] = []
) {
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle: `command done: ${oracle}`, detail: JSON.stringify(detail) })
  const stuck = await settle(page, api)
  const { alerts, toasts } = await shown(page)
  const sent = api.writes(since).map(({ path }) => path)
  if (sent.length !== 1) add('it is sent once', sent)
  if (stuck.length) add('nothing stays busy', stuck)
  const state = await stateOf(page)
  if (state !== (command === 'stop' ? 'stopped' : 'running')) add('the new state shows', state)
  const stale = toasts.filter((toast) => before.includes(toast))
  if (stale.length) add("the failure's toast goes", stale)
  const left = [...withoutNotices(alerts, notices), ...withoutNotices(toasts, stale)]
  if (left.length) add('no error is told', left)
  return found
}

for (const route of PAGES)
  for (const command of COMMANDS) {
    const name = `${route} | ${command}`

    for (const kind of ['control', 'double'] as const) {
      test(`${name} | ${kind}`, async ({ page }, testInfo) => {
        const { api, errors, notices } = await ready(page, route, command)
        const button = buttonOf(page, command)
        const mark = api.log.length
        if (kind === 'double') {
          api.writeDelay = 300
          await button.evaluate((element: HTMLElement) => (element.click(), element.click()))
        } else await button.click()
        const violations = await judgeDone(page, api, command, mark, notices)
        if (errors.length)
          violations.push({
            oracle: 'command done: no error logged',
            detail: JSON.stringify(errors),
          })
        if (violations.length) await saveEvidence(page, evidenceOf(`${name} | ${kind}`))
        await report(testInfo, { name: route, kind }, violations)
      })
    }

    for (const kind of FAULTS) {
      const label = `${name} | ${kind}`
      test(label, async ({ page }, testInfo) => {
        const { api, errors, notices } = await ready(page, route, command)
        const before = await stateOf(page)
        const pending = await pendingOf(page)
        let mark = api.log.length
        if (kind === 'dead') api.firewall.service!.dead = true
        else api.fault = { kind, target: 'writes' }
        await buttonOf(page, command).click()

        const violations: Violation[] = []
        const stuck =
          kind === 'dead' ? await settle(page, api) : await failed(page, api, kind, violations)
        const under = await shown(page)
        // A service that does not come up is down, whatever it was before.
        const expected = kind !== 'dead' ? before : command === 'stop' ? 'running' : 'stopped'
        const alerts = withoutNotices(under.alerts, notices)
        const told = [...alerts, ...under.toasts]
        violations.push(
          ...judgeAction({
            // Its cause is looked for below.
            kind: kind === 'dead' ? 'rejected' : kind,
            shown: { ...under, alerts },
            stuck,
            errors: [...errors],
            sent: api.writes(mark).map(({ path }) => path),
            stateKept: (await stateOf(page)) === expected,
            pendingKept: (await pendingOf(page)) === pending,
          })
        )
        const cause = command === 'stop' ? TEXT.stillRunning : TEXT.notRunning
        if (kind === 'dead' && !told.some((text) => text.includes(cause)))
          violations.push({ oracle: 'action: the cause is told', detail: JSON.stringify(told) })
        if (violations.length) await saveEvidence(page, evidenceOf(label))

        // The fault goes, and the user tries again: a service that is down is started.
        api.fault = null
        api.firewall.service!.dead = false
        const again = kind === 'dead' && command === 'restart' ? 'start' : command
        mark = api.log.length
        await buttonOf(page, again).click({ timeout: 5000 })
        const after = await judgeDone(page, api, again, mark, notices, under.toasts)
        if (after.length) await saveEvidence(page, evidenceOf(`${label} | after`))
        await report(testInfo, { name: route, kind }, [...violations, ...after])
      })
    }
  }
