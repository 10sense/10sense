import { expect, test, type Locator, type Page } from '@playwright/test'
import { APPLY_FAULTS, failed, report } from './cases'
import type { ReplayApi } from './api'
import { pendingOf } from './form'
import { judgeAction, type Violation } from './oracles'
import { settle, shown, visit } from './page'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'

/** Something on a page that turns records, or a service, on or off. */
interface Toggle {
  route: string
  what: 'row' | 'log' | 'selected' | 'all' | 'switch'
}

/** Those the recordings have a record for. The others use the same slice, `toggleSlice`. */
const TOGGLES: Toggle[] = [
  ...[
    '/firewall/aliases/list',
    '/firewall/nat/source-nat',
    '/firewall/rules/all-rules',
    '/services/captive-portal/zones',
    '/services/intrusion-detection/rulesets',
    '/services/monit/alerts',
    '/services/monit/services',
    '/services/router-advertisements/interfaces',
  ].map((route) => ({ route, what: 'row' as const })),
  ...['/firewall/nat/source-nat', '/firewall/rules/all-rules'].map((route) => ({
    route,
    what: 'log' as const,
  })),
  ...[
    '/firewall/aliases/list',
    '/firewall/rules/all-rules',
    '/routing/routes/static',
    '/routing/gateways',
  ].map((route) => ({ route, what: 'selected' as const })),
  { route: '/services/intrusion-detection/rulesets', what: 'all' },
  { route: '/vpn/ipsec/connections', what: 'switch' },
  { route: '/vpn/wireguard/instances', what: 'switch' },
]

/** The control to press, once what it acts on is chosen. */
async function controlOf(page: Page, what: Toggle['what']): Promise<Locator> {
  const rows = page.locator('main tbody tr')
  switch (what) {
    case 'row':
      return rows.locator('input[type=checkbox]:enabled:not([aria-label^="Select "])').first()
    case 'log':
      return rows.locator('button[aria-pressed]:enabled').first()
    case 'switch':
      return page.locator('main input[role=switch]:enabled').first()
    case 'all':
      return page
        .locator('main button:enabled')
        .filter({ hasText: /^(Enable|Disable) all$/ })
        .first()
    case 'selected': {
      // Two, for the actions that send a request for each.
      const boxes = rows.locator('input[type=checkbox][aria-label^="Select "]:enabled')
      const count = Math.min(2, await boxes.count())
      for (let index = 0; index < count; index++) await boxes.nth(index).check()
      return page
        .locator('button:enabled')
        .filter({ hasText: /^\s*(Enable|Disable)\s*$/ })
        .first()
    }
  }
}

/** What the page shows as on and off: each row's state, and the switch's. */
const statesOf = (page: Page) =>
  page.locator('main').evaluate((main) =>
    [
      ...main.querySelectorAll<HTMLInputElement>(
        'tbody tr input[type=checkbox]:not([aria-label^="Select "]), input[role=switch]'
      ),
    ]
      .map((box) => String(box.checked))
      .concat(
        [...main.querySelectorAll('tbody tr button[aria-pressed]')].map(
          (button) => button.getAttribute('aria-pressed')!
        )
      )
      .join()
  )

async function ready(page: Page, { route, what }: Toggle) {
  const { api, errors } = await open(page, route)
  await visit(page, route)
  expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
  const control = await controlOf(page, what)
  await expect(control, 'harness: nothing to press').toBeVisible()
  const { alerts: notices } = await shown(page)
  errors.length = 0
  return { api, errors, notices, control }
}

/** The rules for a toggle that works. The list it loads again is the recorded one: not judged. */
async function judgeDone(page: Page, api: ReplayApi, since: number, notices: string[]) {
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle: `done: ${oracle}`, detail: JSON.stringify(detail) })
  const stuck = await settle(page, api)
  const { alerts, errors } = await shown(page)
  const sent = api.writes(since).map(({ path }) => path)
  if (sent.length === 0 || new Set(sent).size !== sent.length) add('it is sent once', sent)
  if (stuck.length) add('nothing stays busy', stuck)
  const left = [...withoutNotices(alerts, notices), ...withoutNotices(errors, notices)]
  if (left.length) add('no error is left', left)
  if (!(await pendingOf(page))) add('it waits to be applied', 'nothing is pending')
  return found
}

for (const toggle of TOGGLES) {
  const { route, what } = toggle
  const name = `${route} | toggle ${what}`

  for (const kind of ['control', 'double'] as const) {
    test(`${name} | ${kind}`, async ({ page }, testInfo) => {
      const { api, errors, notices, control } = await ready(page, toggle)
      const mark = api.log.length
      if (kind === 'double') {
        api.writeDelay = 300
        await control.evaluate((element: HTMLElement) => (element.click(), element.click()))
      } else await control.click()
      const violations = await judgeDone(page, api, mark, notices)
      if (errors.length)
        violations.push({ oracle: 'done: no error logged', detail: JSON.stringify(errors) })
      if (violations.length) await saveEvidence(page, evidenceOf(`${name} | ${kind}`))
      await report(testInfo, { name: route, kind }, violations)
    })
  }

  for (const kind of APPLY_FAULTS) {
    // Upstream's answer to logging is "ok" or an error, never a refusal.
    if (what === 'log' && kind === 'rejected') continue
    const label = `${name} | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors, notices, control } = await ready(page, toggle)
      const states = await statesOf(page)
      const pending = await pendingOf(page)
      let mark = api.log.length
      api.fault = { kind, target: 'writes' }
      await control.click()

      const violations: Violation[] = []
      const stuck = await failed(page, api, kind, violations)
      const under = await shown(page)
      violations.push(
        ...judgeAction({
          kind,
          shown: { ...under, alerts: withoutNotices(under.alerts, notices) },
          stuck,
          errors: [...errors],
          sent: api.writes(mark).map(({ path }) => path),
          stateKept: (await statesOf(page)) === states,
          pendingKept: (await pendingOf(page)) === pending,
        })
      )
      if (violations.length) await saveEvidence(page, evidenceOf(label))

      api.fault = null
      mark = api.log.length
      await control.click()
      const after = await judgeDone(page, api, mark, notices)
      if (after.length) await saveEvidence(page, evidenceOf(`${label} | after`))
      await report(testInfo, { name: route, kind }, [...violations, ...after])
    })
  }
}
