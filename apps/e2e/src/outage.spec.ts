import { expect, test, type Page } from '@playwright/test'
import { PROBE, type OutageBy, type ReplayApi } from './api'
import { answered, baselineOf } from './baseline'
import { report } from './cases'
import { Findings, pass } from './courses'
import { edited, recordOf, type Subject } from './edited'
import { becomesReady, valuesOf } from './form'
import { NEW_RECORDS } from './forms'
import { judgeRecovery, UNCAUGHT } from './oracles'
import { settle, settledSnapshot, shown, snapshot, TEXT, visit } from './page'
import { hasRecording, isPolled, loadRecording, ownTargets, targetKey } from './recording'
import { SHELL_ROUTE } from './routes'
import { evidenceOf, open, overlay, saveEvidence, withoutNotices } from './session'

/** One page of each kind. */
const PAGES = {
  list: '/firewall/groups',
  'paged list': '/firewall/diagnostics/states/list',
  'settings form': '/services/unbound/settings',
  drawer: '/firewall/groups/create',
  'polled graph': '/reporting/traffic/graph',
  'polled table': '/settings/activity/processes',
  log: '/firewall/log-files/plain',
  'live log': '/firewall/log-files/live',
  dashboard: '/dashboard',
  'job panel': '/settings/updates/audit',
}

const ALIAS = '/firewall/aliases/list/edit/:id'
const NEW = '/firewall/groups/create'
const SETTINGS = '/services/unbound/settings'
const FORMS: Subject[] = [
  { name: ALIAS, route: recordOf(ALIAS) ?? '', place: 'drawer' },
  { name: NEW, route: NEW, place: 'drawer', record: NEW_RECORDS[NEW] },
  { name: SETTINGS, route: SETTINGS, place: 'page' },
]

const CAUSES: OutageBy[] = ['unreachable', 'offline', 502, 503, 504]
const says = (by: OutageBy) => TEXT.outageCause[typeof by === 'number' ? 'gateway' : by]

/** What the browser says of its own connection. The page itself comes from disk all the same. */
const online = (page: Page, is: boolean) =>
  page.evaluate((onLine) => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => onLine })
    window.dispatchEvent(new Event(onLine ? 'online' : 'offline'))
  }, is)

async function begin(page: Page, api: ReplayApi, by: OutageBy = 'unreachable') {
  if (by === 'offline') await online(page, false)
  api.fault = { kind: 'outage', by }
}

async function end(page: Page, api: ReplayApi, by: OutageBy = 'unreachable') {
  api.fault = null
  if (by === 'offline') await online(page, true)
}

/** From the end of an outage: the longest wait for the next check (6 s), and "Reconnected". */
const BACK = 14

/** The overlay has gone, in the browser's time. */
const gone = (page: Page) =>
  expect
    .poll(async () => (await shown(page)).outage, { timeout: 5000 })
    .toBeNull()
    .catch(() => undefined)

/** The rules while the firewall is away. */
async function judgeAway(page: Page, found: Findings, by: OutageBy, notices: string[]) {
  const { outage, alerts, toasts } = await shown(page)
  if (!outage?.includes(TEXT.outageTitle)) found.add('the overlay shows', outage)
  else if (!outage.includes(says(by))) found.add('the overlay says why', outage)
  const told = withoutNotices(alerts, notices)
  if (told.length) found.add('no error under the overlay', told)
  if (toasts.length) found.add('no toast', toasts)
}

/** Checks go on: at least every 6 s, and not all the time. */
function judgeChecks(api: ReplayApi, found: Findings, since: number, seconds: number) {
  const checks = api.log.slice(since).filter(({ path }) => path === PROBE).length
  if (checks < seconds / 8 || checks > seconds / 2)
    found.add('the firewall is checked now and then', `${checks} times in ${seconds} s`)
}

/**
 * What a page asks for again by itself, less often than a recording shows
 * (`isPolled`): the hosts of the graph, a log that follows, the widgets.
 */
const REFRESHED: Record<string, RegExp> = {
  '/reporting/traffic/graph': /\/traffic\/top\//,
  '/firewall/log-files/plain': /\/log\/core\/filter$/,
  '/dashboard':
    /\/(search_gateway|interfaces_info|service\/search|system_resources|cpu_usage\/stream)$/,
}

/** What the page asks for once, when it opens. */
const askedOnce = (route: string) => {
  const recording = loadRecording(route)
  return ownTargets(recording, loadRecording(SHELL_ROUTE))
    .filter((target) => !isPolled(recording, target) && !REFRESHED[route]?.test(target.path))
    .map(targetKey)
}

for (const [kind, route] of Object.entries(PAGES).filter(([, route]) => hasRecording(route))) {
  /** A first load that meets the outage, which `course` plays and ends. */
  const loads = (
    name: string,
    course: (page: Page, api: ReplayApi, found: Findings, notices: string[]) => Promise<void>
  ) =>
    test(`${route} | ${name}`, async ({ page, context }, testInfo) => {
      const baseline = await baselineOf(route, context)
      await page.clock.install()
      const { api, errors } = await open(page, route)
      errors.length = 0
      const found = new Findings('outage')
      const mark = api.log.length
      await course(page, api, found, baseline.notices)
      await gone(page)
      const stuck = await settle(page, api)
      const after = await shown(page)
      const violations = judgeRecovery(
        { ...after, alerts: withoutNotices(after.alerts, baseline.notices) },
        stuck,
        await settledSnapshot(page, baseline.page),
        baseline.page
      )
      const counts = answered(api, mark)
      const wrong = askedOnce(route)
        .map((key) => ({ key, is: counts.get(key) ?? 0, expected: baseline.asked.get(key) ?? 0 }))
        .filter(({ is, expected }) => is !== expected)
      if (wrong.length) found.add('each read that waited is answered once', wrong)
      if (api.writes(mark).length) found.add('nothing is written', api.writes(mark))
      const uncaught = errors.filter((line) => line.startsWith(UNCAUGHT))
      if (uncaught.length) found.add('no uncaught error', uncaught)
      violations.push(...found.list)
      if (violations.length) await saveEvidence(page, evidenceOf(testInfo.title))
      await report(testInfo, { name: route, kind: `${kind}, ${name}` }, violations)
    })

  for (const by of CAUSES)
    loads(`loads | ${by}`, async (page, api, found, notices) => {
      await begin(page, api, by)
      await visit(page, route)
      await overlay(page)
      const since = api.log.length
      await pass(page, api, 60)
      await judgeAway(page, found, by, notices)
      judgeChecks(api, found, since, 60)
      await end(page, api, by)
      await pass(page, api, BACK)
    })

  loads('loads | away three times', async (page, api) => {
    await begin(page, api)
    await visit(page, route)
    await overlay(page)
    for (let time = 0; time < 3; time++) {
      await begin(page, api)
      await pass(page, api, 8)
      await end(page, api)
      // Back, and "Reconnected" still shows when it goes away again.
      await pass(page, api, 2)
    }
    await pass(page, api, BACK)
  })

  loads('loads | back while a check runs', async (page, api, found, notices) => {
    await begin(page, api)
    await visit(page, route)
    await overlay(page)
    api.fault = { kind: 'outage', hold: true }
    // Shorter than a check may take (15 s).
    await pass(page, api, 10)
    await judgeAway(page, found, 'unreachable', notices)
    await end(page, api)
    await pass(page, api, BACK)
  })

  test(`${route} | stands still`, async ({ page }, testInfo) => {
    await page.clock.install()
    const { api, errors } = await open(page, route)
    await visit(page, route)
    await pass(page, api, 20)
    expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
    const { alerts: notices } = await shown(page)
    const before = await snapshot(page)
    errors.length = 0
    const found = new Findings('outage')
    const mark = api.log.length
    await begin(page, api)
    // The health check finds it, every 30 s.
    await pass(page, api, 60)
    await judgeAway(page, found, 'unreachable', notices)
    await end(page, api)
    await pass(page, api, BACK)
    await gone(page)
    const stuck = await settle(page, api)
    const after = await shown(page)
    const violations = judgeRecovery(
      { ...after, alerts: withoutNotices(after.alerts, notices) },
      stuck,
      await settledSnapshot(page, before),
      before
    )
    const counts = answered(api, mark)
    const again = askedOnce(route).filter((key) => counts.has(key))
    if (again.length) found.add('the page does not load again', again)
    const uncaught = errors.filter((line) => line.startsWith(UNCAUGHT))
    if (uncaught.length) found.add('no uncaught error', uncaught)
    violations.push(...found.list)
    if (violations.length) await saveEvidence(page, evidenceOf(testInfo.title))
    await report(testInfo, { name: route, kind: `${kind}, stands still` }, violations)
  })
}

const focused = (page: Page) => page.evaluate(() => document.activeElement?.id ?? null)

for (const subject of FORMS) {
  for (const by of CAUSES) {
    test(`${subject.name} | unsaved edits | ${by}`, async ({ page }, testInfo) => {
      await page.clock.install()
      const { api, form, save, field, notices } = await edited(page, subject)
      const values = JSON.stringify(await valuesOf(form))
      const focus = await focused(page)
      const found = new Findings('outage')
      const mark = api.log.length
      await begin(page, api, by)
      await pass(page, api, 60)
      await judgeAway(page, found, by, notices)
      // Neither the mouse nor the keyboard gets to the form.
      const reached = await save.click({ trial: true, timeout: 500 }).then(
        () => true,
        () => false
      )
      if (reached) found.add('nothing under the overlay can be used', 'Save can be pressed')
      await page.keyboard.press('Enter')
      await pass(page, api, 4)
      if (api.writes(mark).length) found.add('nothing is written', api.writes(mark))
      await end(page, api, by)
      await pass(page, api, BACK)
      await gone(page)
      await judgeForm(page, api, subject, found, values, notices, null)
      if (/^switch|^select/.test(field) === false && (await focused(page)) !== focus)
        found.add('the focus goes back to the field', { was: focus, is: await focused(page) })
      await judgeSave(page, api, save, found)
      if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
      await report(testInfo, { name: subject.name, kind: `edits, ${by}`, field }, found.list)
    })

    test(`${subject.name} | saves | ${by}`, async ({ page }, testInfo) => {
      await page.clock.install()
      const { api, form, save, field, notices } = await edited(page, subject)
      const values = JSON.stringify(await valuesOf(form))
      const found = new Findings('outage')
      const mark = api.log.length
      await begin(page, api, by)
      await save.click()
      await overlay(page)
      await pass(page, api, 30)
      const { outage } = await shown(page)
      if (!outage?.includes(says(by))) found.add('the overlay says why', outage)
      await end(page, api, by)
      await pass(page, api, BACK)
      await gone(page)
      const sent = api.writes(mark)
      if (sent.length !== 1) found.add('the save is sent once', sent)
      await judgeForm(page, api, subject, found, values, notices, TEXT.unreachable)
      await judgeSave(page, api, save, found)
      if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
      await report(testInfo, { name: subject.name, kind: `save, ${by}`, field }, found.list)
    })
  }
}

/** The form after an outage: as it was, with the error of a save that failed, or none. */
async function judgeForm(
  page: Page,
  api: ReplayApi,
  { place }: Subject,
  found: Findings,
  values: string,
  notices: string[],
  error: string | null
) {
  const stuck = await settle(page, api)
  if (stuck.length) found.add('nothing stays busy', stuck)
  const { outage, alerts, toasts } = await shown(page)
  if (outage !== null) found.add('the overlay goes', outage)
  const form = page.locator(
    place === 'drawer' ? '.route-drawer form' : 'main form:has([type=submit])'
  )
  if (!(await form.isVisible())) return found.add('the form stays open', 'it is gone')
  if (JSON.stringify(await valuesOf(form)) !== values)
    found.add('the edits are kept', 'they are not')
  const told = [...withoutNotices(alerts, notices), ...toasts]
  if (error ? told.length !== 1 || !told[0]!.includes(error) : told.length > 0)
    found.add('it says what went wrong, once', { expected: error, told })
}

/** Saving works now, once. */
async function judgeSave(
  page: Page,
  api: ReplayApi,
  save: ReturnType<Page['locator']>,
  found: Findings
) {
  const mark = api.log.length
  if (!(await becomesReady(save))) return found.add('it can be saved afterwards', 'it cannot')
  await save.click()
  await settle(page, api)
  const sent = api.writes(mark).map(({ path }) => path)
  if (sent.length === 0 || new Set(sent).size !== sent.length)
    found.add('saving afterwards works, once', sent)
}
