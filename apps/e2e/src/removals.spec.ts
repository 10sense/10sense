import { expect, test, type Locator, type Page } from '@playwright/test'
import type { FaultKind, ReplayApi } from './api'
import { APPLY_FAULTS, failed, report } from './cases'
import { pendingOf } from './form'
import { judgeAction, type Violation } from './oracles'
import { settle, shown, visit } from './page'
import { hasRecording } from './recording'
import { RECORD_ROUTES, recordType } from './routes'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'

/** Where a record is removed: in its drawer, for those chosen in a list, or on its row. */
type Where = 'drawer' | 'selected' | 'row'

interface Removal {
  name: string
  /** Of a drawer several records of the type, as not every one can be removed. */
  routes: string[]
  where: Where
}

/** A ruleset comes with the firewall: its drawer only turns it on or off. */
const canGo = (type: string) => !type.startsWith('/services/intrusion-detection/rulesets/')

const REMOVALS: Removal[] = [
  ...[...new Set(RECORD_ROUTES.map(recordType))].filter(canGo).map((name) => ({
    name,
    routes: RECORD_ROUTES.filter((route) => recordType(route) === name && hasRecording(route)),
    where: 'drawer' as const,
  })),
  ...[
    '/firewall/aliases/list',
    '/firewall/rules/all-rules',
    '/routing/routes/static',
    '/routing/gateways',
    '/firewall/diagnostics/states/list',
  ].map((name) => ({ name, routes: [name], where: 'selected' as const })),
  ...[
    '/firewall/diagnostics/aliases',
    '/routing/routes/table',
    '/firewall/diagnostics/states/list',
  ].map((name) => ({ name, routes: [name], where: 'row' as const })),
]

/** Only a record of the configuration can be in use, not an entry of a table. */
const FAULTS: FaultKind[] = [...APPLY_FAULTS, 'inUse']
const isRecord = ({ name }: Removal) =>
  !/^\/(firewall\/diagnostics|routing\/routes\/table)/.test(name)

const drawerOf = (page: Page) => page.locator('.route-drawer')

function buttonOf(page: Page, where: Where): Locator {
  const label = /^\s*(Remove|Drop)/
  if (where === 'drawer')
    return drawerOf(page)
      .locator('[aria-haspopup=dialog]')
      .filter({ hasText: /^\s*Remove \w/ })
  if (where === 'row')
    return page.locator('main tbody tr button:enabled').filter({ hasText: label }).first()
  return page
    .locator('button[aria-haspopup=dialog]:not(tbody *):not(.route-drawer *)')
    .filter({ hasText: /^\s*(Remove|Drop)( selected)?\s*$/ })
}

/** Opens what is to be removed, and chooses it. */
async function ready(page: Page, { routes, where }: Removal) {
  const { api, errors } = await open(page, routes[0]!, ...routes.slice(1))
  for (const route of routes) {
    await visit(page, route)
    expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
    if (where !== 'drawer') break
    const button = buttonOf(page, where)
    if ((await button.count()) > 0 && (await button.isEnabled())) break
  }
  if (where === 'selected') {
    const boxes = page.locator('main tbody input[type=checkbox][aria-label^="Select "]:enabled')
    const count = Math.min(2, await boxes.count())
    for (let index = 0; index < count; index++) await boxes.nth(index).check()
  }
  const button = buttonOf(page, where)
  await expect(button, 'harness: nothing to remove').toBeEnabled()
  const { alerts: notices } = await shown(page)
  errors.length = 0
  return { api, errors, notices, button }
}

/** Removes, once it is confirmed where the page asks. */
async function remove(page: Page, button: Locator, twice = false) {
  const asks = (await button.getAttribute('aria-haspopup')) === 'dialog'
  await button.click()
  const proceed = asks ? page.locator('.confirm-popover button.bg-error') : null
  if (!proceed) return
  if (twice) await proceed.evaluate((element: HTMLElement) => (element.click(), element.click()))
  else await proceed.click()
}

/** The rules for a removal that works. The list it loads again is the recorded one: not judged. */
async function judgeRemoved(
  page: Page,
  api: ReplayApi,
  where: Where,
  since: number,
  notices: string[]
) {
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle: `removed: ${oracle}`, detail: JSON.stringify(detail) })
  const stuck = await settle(page, api)
  const { alerts, toasts } = await shown(page)
  const sent = api.writes(since).map(({ url }) => url)
  if (sent.length === 0 || new Set(sent).size !== sent.length) add('it is sent once', sent)
  if (stuck.length) add('nothing stays busy', stuck)
  if (toasts.length !== 1) add('one toast says so', toasts)
  if (where === 'drawer' && (await drawerOf(page).isVisible())) add('the drawer closes', alerts)
  const left = where === 'drawer' ? [] : withoutNotices(alerts, notices)
  if (left.length) add('no error is left', left)
  return found
}

for (const removal of REMOVALS) {
  const { name, where } = removal
  const title = `${name} | remove ${where}`

  for (const kind of ['control', 'double'] as const) {
    // Without a question to answer, `toggle | double` covers a button pressed twice.
    if (kind === 'double' && name === '/firewall/diagnostics/aliases') continue
    const label = `${title} | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors, notices, button } = await ready(page, removal)
      const mark = api.log.length
      if (kind === 'double') api.writeDelay = 300
      await remove(page, button, kind === 'double')
      const violations = await judgeRemoved(page, api, where, mark, notices)
      if (errors.length)
        violations.push({ oracle: 'removed: no error logged', detail: JSON.stringify(errors) })
      if (violations.length) await saveEvidence(page, evidenceOf(label))
      const saves = api.writes(mark).map(({ path }) => path)
      await report(testInfo, { name, kind, saves }, violations)
    })
  }

  for (const kind of FAULTS) {
    if (kind === 'inUse' && !isRecord(removal)) continue
    const label = `${title} | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors, notices, button } = await ready(page, removal)
      const rows = await page.locator('main tbody tr').count()
      const pending = await pendingOf(page)
      let mark = api.log.length
      api.fault = { kind, target: 'writes' }
      await remove(page, button)

      const violations: Violation[] = []
      const stuck = await failed(page, api, kind, violations)
      const under = await shown(page)
      const isThere =
        where === 'drawer'
          ? await drawerOf(page).isVisible()
          : (await page.locator('main tbody tr').count()) === rows
      violations.push(
        ...judgeAction({
          kind,
          shown: { ...under, alerts: withoutNotices(under.alerts, notices) },
          stuck,
          errors: [...errors],
          sent: api.writes(mark).map(({ url }) => url),
          stateKept: isThere,
          pendingKept: (await pendingOf(page)) === pending,
        })
      )
      if (violations.length) await saveEvidence(page, evidenceOf(label))

      // The fault goes, and the user removes it again, from where it still is.
      api.fault = null
      if (await button.isEnabled({ timeout: 2000 }).catch(() => false)) {
        mark = api.log.length
        await remove(page, button)
        const after = await judgeRemoved(page, api, where, mark, notices)
        if (after.length) await saveEvidence(page, evidenceOf(`${label} | after`))
        violations.push(...after)
      } else violations.push({ oracle: 'action: it can be tried again', detail: 'no button' })
      await report(testInfo, { name, kind }, violations)
    })
  }
}
