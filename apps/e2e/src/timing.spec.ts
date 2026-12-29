import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { isApply, PROBE, type Met, type ReplayApi } from './api'
import { baselineOf } from './baseline'
import { report } from './cases'
import { Findings, Gate, pass } from './courses'
import { edited, type Subject } from './edited'
import { becomesReady, formOf, valuesOf } from './form'
import { NEW_RECORDS } from './forms'
import { diff, UNCAUGHT } from './oracles'
import { settle, settledSnapshot, shown, snapshot, TEXT, visit } from './page'
import { canSave, hasRecording, loadRecording, ownTargets, targetKey } from './recording'
import { RECORD_ROUTES, recordType, SHELL_ROUTE } from './routes'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'

/** Where the user goes meanwhile. */
const ELSEWHERE = '/settings/users/groups'

async function done(
  page: Page,
  testInfo: TestInfo,
  name: string,
  kind: string,
  errors: string[],
  found: Findings
) {
  const uncaught = errors.filter((line) => line.startsWith(UNCAUGHT))
  if (uncaught.length) found.add('no uncaught error', uncaught)
  if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
  await report(testInfo, { name, kind }, found.list)
}

/** What it says besides its standing `notices`. */
async function told(page: Page, notices: string[]) {
  const { alerts, toasts } = await shown(page)
  return [...withoutNotices(alerts, notices), ...toasts]
}

/**
 * The top bar without what a case may change there: the firmware's state, which
 * is as each page's recording has it, and a connection that was slow, which the
 * bar tells until the next health check.
 */
const barred = (snapshot: string) =>
  snapshot
    .replace(/- button "(The firmware is up to date|Updates have not been checked for)"/, '')
    .replace('(slow connection)', '(connected)')

/** The page is as `usual`, a snapshot of it without a fault. */
async function same(page: Page, usual: string, found: Findings, rule: string) {
  const expected = barred(usual)
  let is = barred(await settledSnapshot(page, usual))
  if (is !== expected) {
    await page.waitForTimeout(500)
    is = barred(await snapshot(page))
  }
  if (is !== expected) found.add(rule, diff(expected, is))
}

const keysOf = (route: string) =>
  new Set(ownTargets(loadRecording(route), loadRecording(SHELL_ROUTE)).map(targetKey))

// ---- Late answers: the first comes after the second, which must stand.

/** Lists that the firewall searches, with entries recorded. */
const SEARCHED = [
  '/firewall/diagnostics/aliases',
  '/firewall/diagnostics/sessions',
  '/firewall/diagnostics/states/list',
  '/firewall/log-files/plain',
  '/services/unbound/logs',
  '/vpn/wireguard/logs',
].filter(hasRecording)

/** A page of the recorded list with `count` of its rows, to tell two answers apart. */
function rowsOf(route: string, path: string, count: number): string {
  const { body } = loadRecording(route).exchanges.find(({ url }) => url.split('?')[0] === path)!
  const answer = JSON.parse(body) as { rows: unknown[] }
  return JSON.stringify({ ...answer, rows: answer.rows.slice(0, count), total: count })
}

/** The late question: another search, or the list's next page. */
for (const first of ['search', 'page'] as const)
  for (const route of SEARCHED) {
    if (first === 'page' && route.includes('log')) continue // Logs scroll, and have no pages.
    test(`${route} | late answer | ${first}`, async ({ page }, testInfo) => {
      const { api, errors } = await open(page, route)
      await visit(page, route)
      expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
      errors.length = 0
      const found = new Findings('timing')
      const late = new Gate()
      let held = 0
      api.meet = async ({ path }, request): Promise<Met> => {
        const posted = request.postData() ?? ''
        if (first === 'search' ? posted.includes('fuzz-first') : /"current":2\b/.test(posted)) {
          held++
          await late.opened
          return { body: rowsOf(route, path, 1) }
        }
        return posted.includes('fuzz-second') ? { body: rowsOf(route, path, 3) } : undefined
      }
      const search = page.locator('main input[type=search]').first()
      if (first === 'search') await search.fill('fuzz-first')
      else await page.locator('main .v-pagination__next button').first().click()
      await expect.poll(() => held, 'harness: nothing was asked for first').toBeGreaterThan(0)
      await search.fill('fuzz-second')
      await page.waitForTimeout(600)
      expect(await settle(page, api), 'the second answer does not settle').toEqual([])
      const rows = page.locator('main tbody tr:visible')
      const second = await rows.count()
      const before = await snapshot(page)
      late.open()
      await page.waitForTimeout(300)
      await settle(page, api)
      if ((await rows.count()) !== second || (await settledSnapshot(page, before)) !== before)
        found.add('the later question keeps its answer', {
          rows: second,
          after: await rows.count(),
        })
      await done(page, testInfo, route, `late ${first}`, errors, found)
    })
  }

/** Two records of a type: the drawer goes from the one to the other. */
const TWO = [...new Set(RECORD_ROUTES.map(recordType))].flatMap((type) => {
  const routes = RECORD_ROUTES.filter(
    (route) => recordType(route) === type && hasRecording(route) && canSave(loadRecording(route))
  )
  return routes.length > 1 ? [{ type, first: routes[0]!, second: routes[1]! }] : []
})

for (const { type, first, second } of TWO)
  test(`${type} | late answer | record`, async ({ page }, testInfo) => {
    const { api, errors } = await open(page, first, second)
    const late = new Gate()
    let held = 0
    const id = first.split('/').at(-1)!
    api.meet = async ({ url }): Promise<Met> => {
      if (url.includes(id)) {
        held++
        await late.opened
      }
      return undefined
    }
    const found = new Findings('timing')
    await visit(page, first)
    await expect.poll(() => held, 'harness: the record was not asked for').toBeGreaterThan(0)
    // Until its record comes, the drawer looks the same: nothing to wait for (`visit`).
    await visit(page, second).catch(() => undefined)
    await settle(page, api)
    const { form } = formOf(page, 'drawer')
    await expect(form, 'no form').toBeVisible()
    const values = JSON.stringify(await valuesOf(form))
    late.open()
    await page.waitForTimeout(300)
    const stuck = await settle(page, api)
    if (stuck.length) found.add('nothing stays busy', stuck)
    if (JSON.stringify(await valuesOf(form)) !== values)
      found.add('the drawer keeps the record it is about', 'its fields changed')
    await done(page, testInfo, type, 'late record', errors, found)
  })

// ---- Leaving with something under way.

const LEFT = [
  '/firewall/groups',
  '/firewall/aliases/list',
  '/firewall/diagnostics/states/list',
  '/services/unbound/settings',
  '/reporting/traffic/graph',
  '/reporting/unbound/overview',
  '/firewall/log-files/plain',
  '/firewall/log-files/live',
  '/dashboard',
  '/settings/updates/audit',
].filter(hasRecording)

for (const route of LEFT)
  for (const fault of [null, 'http500'] as const) {
    const how = fault ? 'fails' : 'works'
    test(`${route} | left while it loads | ${how}`, async ({ page, context }, testInfo) => {
      const elsewhere = await baselineOf(ELSEWHERE, context)
      const { api, errors } = await open(page, route, ELSEWHERE)
      const found = new Findings('timing')
      const own = keysOf(route)
      const late = new Gate()
      let held = 0
      let holding = true
      api.meet = async (sent): Promise<Met> => {
        if (!holding || !own.has(targetKey(sent))) return undefined
        held++
        await late.opened
        return fault ? { fault } : undefined
      }
      await visit(page, route)
      await expect.poll(() => held, 'harness: nothing was asked for').toBeGreaterThan(0)
      await page.waitForTimeout(300)
      holding = false
      await visit(page, ELSEWHERE)
      await settle(page, api)
      late.open()
      await page.waitForTimeout(500)
      const stuck = await settle(page, api)
      if (stuck.length) found.add('nothing stays busy', stuck)
      const says = await told(page, elsewhere.notices)
      if (says.length) found.add('the next page tells nothing of it', says)
      await same(page, elsewhere.page, found, 'the next page is as always')
      // And back: it loads as if nothing had been.
      const { page: usual, notices } = await baselineOf(route, context)
      await visit(page, route)
      await settle(page, api)
      const back = await told(page, notices)
      if (back.length) found.add('nothing is left of it on return', back)
      await same(page, usual, found, 'the page is as always on return')
      await done(page, testInfo, route, `left, ${how}`, errors, found)
    })
  }

const GROUP = '/firewall/groups/create'
const DRAWER: Subject = {
  name: GROUP,
  route: GROUP,
  place: 'drawer',
  record: NEW_RECORDS[GROUP],
}
const settings = (route: string): Subject => ({ name: route, route, place: 'page' })
const SAVES = [
  DRAWER,
  ...['/services/unbound/settings', '/services/monit/settings', '/services/network-time/settings']
    .filter((route) => hasRecording(route) && loadRecording(route).saves)
    .map(settings),
]

/** A click on a link of the main navigation, whatever covers it. */
const leave = (page: Page) =>
  page
    .locator(`nav a[href="${SHELL_ROUTE}"]`)
    .first()
    .evaluate((link: HTMLElement) => link.click())

for (const subject of SAVES)
  for (const part of ['save', 'apply'] as const) {
    if (part === 'apply' && subject.place === 'drawer') continue
    for (const fault of [null, 'http500', 'noAnswer'] as const)
      test(`${subject.name} | left during the ${part} | ${fault ?? 'works'}`, async ({
        page,
      }, testInfo) => {
        const { api, errors, form, save, notices } = await edited(page, subject)
        const values = JSON.stringify(await valuesOf(form))
        const found = new Findings('timing')
        const late = new Gate()
        let held = 0
        const mark = api.log.length
        api.meet = async (sent): Promise<Met> => {
          if (!sent.write || isApply(sent) !== (part === 'apply')) return undefined
          held++
          await late.opened
          return fault ? { fault } : undefined
        }
        const from = page.url()
        await save.click()
        await expect
          .poll(() => held)
          .toBeGreaterThan(0)
          .catch(() => undefined)
        test.skip(held === 0, 'the save applies itself')
        await leave(page)
        await page.waitForTimeout(700)
        const stayed = page.url() === from
        // The answer closes a drawer or needs it: until then it stays. A tab may go (SettingsForm).
        if (subject.place === 'drawer' && !stayed)
          found.add('a drawer that saves is not left', page.url())
        if (await page.getByText(TEXT.discard).count())
          found.add('it does not ask about edits that are being saved', 'it asks')
        late.open()
        await page.waitForTimeout(500)
        const stuck = await settle(page, api)
        if (stuck.length) found.add('nothing stays busy', stuck)
        const says = await told(page, stayed ? notices : [])
        if (says.length !== 1) {
          // Whether the user learns of it on return.
          await visit(page, subject.route)
          await settle(page, api)
          const onReturn = {
            says: await told(page, notices),
            edits: JSON.stringify(await valuesOf(formOf(page, subject.place).form)) === values,
          }
          found.add('the outcome is told once', { stayed, says, onReturn })
        }
        if (says.length === 1 && fault) {
          const cause = fault === 'http500' ? TEXT.failed(500) : TEXT.unreachable
          if (!says[0]!.includes(cause)) found.add('a failure is told with its cause', says)
        }
        const sent = api.writes(mark).map(({ path }) => path)
        if (new Set(sent).size !== sent.length) found.add('nothing is sent twice', sent)
        if (part === 'save' && fault && stayed) {
          if (!(await form.isVisible()) || JSON.stringify(await valuesOf(form)) !== values)
            found.add('the edits are kept', 'they are not')
          else if (!(await becomesReady(save))) found.add('Save is ready again', 'it is not')
        }
        await done(page, testInfo, subject.name, `left during ${part}, ${fault}`, errors, found)
      })
  }

// ---- Polls that fail, fail again and work.

const POLLED = [
  '/reporting/traffic/graph',
  '/reporting/traffic/top-talkers',
  '/reporting/unbound/overview',
  '/firewall/log-files/live',
  '/firewall/log-files/plain',
  '/services/unbound/logs',
  '/services/network-time/status',
  '/services/network-time/gps-status',
  '/dashboard',
].filter(hasRecording)

/** Longer than the pause between two polls of any of these (a minute). */
const ROUND = 64

for (const route of POLLED)
  for (const fault of ['http500', 'noAnswer', 'payload'] as const)
    test(`${route} | poll | ${fault}`, async ({ page }, testInfo) => {
      await page.clock.install()
      const { api, errors } = await open(page, route)
      await visit(page, route)
      expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
      const own = keysOf(route)
      let mark = api.log.length
      await pass(page, api, ROUND)
      const polled = new Set(
        api.log
          .slice(mark)
          .map(targetKey)
          .filter((key) => own.has(key))
      )
      test.skip(polled.size === 0, 'nothing is polled')
      const { alerts: notices } = await shown(page)
      const content = () => page.locator('main :is(tbody tr, canvas, svg, dd):visible').count()
      const before = await content()
      // A log that cannot be refreshed says so in a warning, over the entries it has.
      const warnings = () => page.locator('main [role=note]:visible').count()
      const standing = await warnings()
      errors.length = 0

      const found = new Findings('timing')
      mark = api.log.length
      api.meet = async (sent) => (polled.has(targetKey(sent)) ? { fault } : undefined)
      let since: number | null = null
      await pass(page, api, ROUND, async () => {
        const { alerts, toasts, busy } = await shown(page)
        const error = withoutNotices(alerts, notices).length > 0 || (await warnings()) > standing
        if (error) since ??= api.log.length
        else if (since !== null) found.add('the error stays while it lasts', 'it went')
        if (toasts.length) found.add('no toast', toasts)
        if (busy.length) found.add('nothing shows as loading', busy)
      })
      const asked = new Set(api.log.slice(mark).map(targetKey))
      const stopped = [...polled].filter((key) => !asked.has(key))
      if (stopped.length) found.add('it goes on asking', stopped)
      if (since === null) found.add('a failed poll is told', 'no error')
      if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))

      api.meet = null
      await pass(page, api, ROUND)
      const says = await told(page, notices)
      if (says.length) found.add('the error goes once it works', says)
      if ((await warnings()) > standing) found.add('the warning goes once it works', 'it stays')
      const after = await content()
      if (after < before) found.add('it is all there afterwards', { before, after })
      await done(page, testInfo, route, `poll, ${fault}`, errors, found)
    })

// ---- Real timeouts, ten times as short.

const TENTH = 10

/** Every request of the app gets a tenth of the time it was given: 1.5 s, and 12 s for an apply. */
const hurry = (page: Page) =>
  page.addInitScript((tenth) => {
    const { get, set } = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'timeout')!
    Object.defineProperty(XMLHttpRequest.prototype, 'timeout', {
      configurable: true,
      get,
      set(ms: number) {
        set!.call(this, ms / tenth)
      },
    })
  }, TENTH)

const never = new Promise<never>(() => {})

for (const route of ['/firewall/groups', '/services/unbound/settings', '/firewall/log-files/plain'])
  test(`${route} | timeout | load`, async ({ page, context }, testInfo) => {
    const { notices, page: usual } = await baselineOf(route, context)
    await hurry(page)
    const { api, errors } = await open(page, route)
    const found = new Findings('timing')
    const own = ownTargets(loadRecording(route), loadRecording(SHELL_ROUTE))
    // The list or form itself: what the page asks its own controller for.
    const target = own.find(({ path }) => /search_item|settings\/get|log\/core/.test(path))!
    api.meet = async (sent) => (targetKey(sent) === targetKey(target) ? never : undefined)
    await visit(page, route)
    await expect
      .poll(async () => (await told(page, notices)).length, { timeout: 28_000 })
      .toBeGreaterThan(0)
      .catch(() => undefined)
    const { outage, busy } = await shown(page)
    const says = await told(page, notices)
    if (!says.some((text) => text.includes(TEXT.noAnswer)))
      found.add('it says that no answer came', says)
    if (outage !== null) found.add('no overlay while the firewall answers', outage)
    if (busy.length) found.add('nothing stays busy', busy)
    // Once more after the check, and no more.
    if (api.count(target) !== 2 && !route.includes('log'))
      found.add('it is asked for twice', api.count(target))
    if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
    api.meet = null
    await visit(page, SHELL_ROUTE)
    await visit(page, route)
    await settle(page, api)
    await same(page, usual, found, 'the page is as always on return')
    await done(page, testInfo, route, 'timeout, load', errors, found)
  })

for (const subject of SAVES)
  for (const part of ['save', 'apply'] as const) {
    if (part === 'apply' && subject.place === 'drawer') continue
    test(`${subject.name} | timeout | ${part}`, async ({ page }, testInfo) => {
      await hurry(page)
      const { api, errors, form, save, notices } = await edited(page, subject)
      const values = JSON.stringify(await valuesOf(form))
      const found = new Findings('timing')
      const mark = api.log.length
      let held = 0
      api.meet = async (sent): Promise<Met> => {
        if (!sent.write || isApply(sent) !== (part === 'apply')) return undefined
        held++
        return never
      }
      await save.click()
      await expect
        .poll(() => held)
        .toBeGreaterThan(0)
        .catch(() => undefined)
      test.skip(held === 0, 'the save applies itself')
      await expect
        .poll(async () => (await told(page, notices)).length, { timeout: 15_000 })
        .toBeGreaterThan(0)
        .catch(() => undefined)
      const stuck = await settle(page, api)
      if (stuck.length) found.add('nothing stays busy', stuck)
      const says = await told(page, notices)
      if (says.length !== 1 || !says[0]!.includes(TEXT.unreachable))
        found.add('it says once that no answer came', says)
      const { outage } = await shown(page)
      if (outage !== null) found.add('no overlay while the firewall answers', outage)
      const sent = api.writes(mark).map(({ path }) => path)
      if (new Set(sent).size !== sent.length) found.add('nothing is sent twice', sent)
      if (part === 'save') {
        if (!(await form.isVisible()) || JSON.stringify(await valuesOf(form)) !== values)
          found.add('the edits are kept', 'they are not')
      } else if (!(await page.getByText(TEXT.notApplied).count()))
        found.add('it says that it is not applied', 'it does not')
      await done(page, testInfo, subject.name, `timeout, ${part}`, errors, found)
    })
  }

/** A health check that hangs: alone, or as everything else does. */
for (const all of [false, true])
  test(`${ELSEWHERE} | timeout | ${all ? 'everything hangs' : 'health check'}`, async ({
    page,
  }, testInfo) => {
    await hurry(page)
    await page.clock.install()
    const { api, errors } = await open(page, ELSEWHERE)
    await visit(page, ELSEWHERE)
    await settle(page, api)
    const { alerts: notices } = await shown(page)
    const found = new Findings('timing')
    // The check that follows a failure goes by `fetch`, the app's own requests do not.
    api.meet = async ({ path }, request) =>
      all || (path === PROBE && request.resourceType() === 'xhr') ? never : undefined
    await pass(page, api, 32)
    // The request's own time is the browser's, the check's the app's.
    await page.waitForTimeout(2000)
    await pass(page, api, 20)
    const { outage } = await shown(page)
    if (all && !outage?.includes(TEXT.outageCause.timeout))
      found.add('the overlay says that it took too long', outage)
    if (!all && outage !== null) found.add('no overlay while the firewall answers', outage)
    const says = await told(page, notices)
    if (says.length) found.add('no error besides', says)
    if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
    api.meet = null
    await pass(page, api, 30)
    await expect
      .poll(async () => (await shown(page)).outage, { timeout: 5000 })
      .toBeNull()
      .catch(() => found.add('the overlay goes', 'it stays'))
    await done(page, testInfo, ELSEWHERE, 'timeout, health', errors, found)
  })
