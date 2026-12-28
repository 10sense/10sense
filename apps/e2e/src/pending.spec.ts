import { expect, test, type Page } from '@playwright/test'
import { APPLY_FAULTS, failed, report } from './cases'
import type { ReplayApi } from './api'
import { pendingOf } from './form'
import { judgePending, type Violation } from './oracles'
import { settle, shown, TEXT, visit } from './page'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'
import { declaredSources, PENDING_PAGES } from './sources'

test('every source the app declares is on a page here', () => {
  const covered = new Set(PENDING_PAGES.flatMap(({ sources }) => sources))
  expect(declaredSources().filter((id) => !covered.has(id))).toEqual([])
  expect(PENDING_PAGES.filter(({ tabs }) => !tabs.length).map(({ page }) => page)).toEqual([])
})

/** The tab with the source's own records, where the app can apply it. */
const HOME: Record<string, RegExp> = {
  'apply:unbound-dnsbl': /\/blocklists$/,
  'apply:d_nat': /\/destination-nat$/,
  'apply:routes': /\/static$/,
  'apply:openvpn': /\/instances$/,
  'apply:aliases': /\/list$/,
}
const homeOf = (source: string, tabs: string[]) => {
  const own = HOME[source] ?? new RegExp(`/${source.replace('apply:', '').replaceAll('_', '-')}$`)
  return tabs.find((tab) => own.test(tab)) ?? tabs[0]!
}

/** The button by the page's title: its main part, and its menu. */
function buttonOf(page: Page) {
  const group = page.getByRole('group', { name: TEXT.pending, exact: true })
  return { main: group.getByRole('button').first(), group, menu: page.locator('.pending-menu') }
}

/**
 * Opens `tab` in a browser in which changes to `sources` were saved before and
 * not applied. An apply loads lists again that other tabs show: they answer too.
 */
async function pendingOn(page: Page, tab: string, sources: string[]) {
  const others = PENDING_PAGES.filter((other) => sources.some((id) => other.sources.includes(id)))
    .flatMap(({ tabs }) => tabs)
    .filter((other) => other !== tab)
  await page.addInitScript(
    (saved) => localStorage.setItem('10sense.reconfigure', saved),
    JSON.stringify(Object.fromEntries(sources.map((id) => [id, { pending: true, changes: [] }])))
  )
  const { api, errors } = await open(page, tab, ...others)
  await visit(page, tab)
  expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
  const { alerts: notices } = await shown(page)
  await expect(buttonOf(page).main, 'no button for what is pending').toBeVisible()
  errors.length = 0
  return { api, errors, notices }
}

/** The rules for an apply that works, started at the log's entry `since` by `press`. */
async function judgeApplied(
  page: Page,
  api: ReplayApi,
  notices: string[],
  press: () => Promise<void>
): Promise<Violation[]> {
  const found: Violation[] = []
  const add = (oracle: string, detail: unknown) =>
    found.push({ oracle: `applied: ${oracle}`, detail: JSON.stringify(detail) })
  const since = api.log.length
  await press()
  // It says so for a few seconds only.
  const said = await buttonOf(page)
    .main.filter({ hasText: TEXT.applied })
    .waitFor({ timeout: 5000 })
    .then(
      () => true,
      () => false
    )
  const stuck = await settle(page, api)
  const { alerts, toasts } = await shown(page)
  const sent = api.writes(since).map(({ path }) => path)
  if (!said) add('the button says so', await buttonOf(page).group.allInnerTexts())
  if (sent.length === 0 || new Set(sent).size !== sent.length) add('the apply is sent once', sent)
  if (stuck.length) add('nothing stays busy', stuck)
  if (await pendingOf(page)) add('nothing is pending', await pendingOf(page))
  const left = [...withoutNotices(alerts, notices), ...toasts]
  if (left.length) add('no error is left', left)
  if (await buttonOf(page).menu.isVisible()) add('the menu closes', 'it is open')
  return found
}

for (const { page: name, sources, tabs } of PENDING_PAGES) {
  for (const source of sources) {
    // On every tab: after a reload, the tab on screen is all that has loaded.
    for (const tab of tabs) {
      const label = `${tab} | pending | control | ${source}`
      test(label, async ({ page }, testInfo) => {
        const { api, errors, notices } = await pendingOn(page, tab, [source])
        const violations = await judgeApplied(page, api, notices, () => buttonOf(page).main.click())
        if (errors.length)
          violations.push({ oracle: 'applied: no error logged', detail: JSON.stringify(errors) })
        if (violations.length) await saveEvidence(page, evidenceOf(label))
        await report(testInfo, { name: tab, kind: 'control' }, violations)
      })
    }

    // The rest is the store's and the button's, the same on each page and tab: once for each source.
    if (PENDING_PAGES.find((other) => other.sources.includes(source))!.page !== name) continue
    const home = homeOf(source, tabs)
    for (const kind of APPLY_FAULTS) {
      const label = `${name} | pending | ${kind} | ${source}`
      test(label, async ({ page }, testInfo) => {
        const { api, errors, notices } = await pendingOn(page, home, [source])
        const { main, menu } = buttonOf(page)
        const before = await pendingOf(page)
        const mark = api.log.length
        api.fault = { kind, target: 'writes' }
        await main.click()

        const violations: Violation[] = []
        const stuck = await failed(page, api, kind, violations)
        const under = await shown(page)
        violations.push(
          ...judgePending({
            kind,
            shown: { ...under, alerts: withoutNotices(under.alerts, notices) },
            menu: (await menu.isVisible()) ? await menu.innerText() : null,
            ready: await main.isEnabled(),
            stuck,
            errors: [...errors],
            sent: api.writes(mark).map(({ path }) => path),
            pendingKept: (await pendingOf(page)) === before,
          })
        )
        if (violations.length) await saveEvidence(page, evidenceOf(label))

        api.fault = null
        const after = await judgeApplied(page, api, notices, () => main.click())
        if (after.length) await saveEvidence(page, evidenceOf(`${label} | after`))
        await report(testInfo, { name, kind }, [...violations, ...after])
      })
    }

    test(`${name} | pending | double | ${source}`, async ({ page }, testInfo) => {
      const { api, notices } = await pendingOn(page, home, [source])
      api.writeDelay = 300
      const violations = await judgeApplied(page, api, notices, () =>
        buttonOf(page).main.evaluate((button: HTMLElement) => (button.click(), button.click()))
      )
      await report(testInfo, { name, kind: 'double' }, violations)
    })

    if (sources.length === 1) continue
    test(`${name} | pending | several | ${source}`, async ({ page }, testInfo) => {
      const { api, errors } = await pendingOn(page, home, sources)
      const { main, menu } = buttonOf(page)
      await main.click()
      const applies = menu.getByRole('button')
      await expect(applies, 'an Apply for each source').toHaveCount(sources.length)
      const mark = api.log.length
      await applies.nth(sources.indexOf(source)).click()
      const stuck = await settle(page, api)

      const violations: Violation[] = []
      const add = (oracle: string, detail: unknown) =>
        violations.push({ oracle: `several: ${oracle}`, detail: JSON.stringify(detail) })
      const left = Object.keys(JSON.parse((await pendingOf(page)) ?? '{}') as object).sort()
      const others = sources.filter((id) => id !== source).sort()
      if (JSON.stringify(left) !== JSON.stringify(others)) add('only that one is applied', left)
      const sent = api.writes(mark).map(({ path }) => path)
      if (sent.length !== 1) add('one apply is sent', sent)
      if (stuck.length) add('nothing stays busy', stuck)
      if (errors.length) add('no error logged', errors)
      await report(testInfo, { name, kind: 'several' }, violations)
    })
  }
}
