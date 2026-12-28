import { expect, test, type Page } from '@playwright/test'
import type { FaultKind, ReplayApi } from './api'
import { failed, report } from './cases'
import { BOOTING_SAYS, type Phase } from './firewallModel'
import { judgeAction, type Violation } from './oracles'
import { settle, shown, TEXT, visit } from './page'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'

/** Where the restart is asked for, a page without polls to go to, and where the app goes after it. */
const POWER = '/power'
const ELSEWHERE = '/firewall/groups'
const HOME = '/dashboard'

const TRIGGERS = ['reboot', 'halt'] as const
type Trigger = (typeof TRIGGERS)[number]

/** What the firewall does from when it accepted, each phase for some seconds of the app's time. */
interface Course {
  name: string
  phases: [Phase, seconds: number][]
  status?: 'denied' | 'unreadable'
  /** It does not come back. */
  gone?: boolean
}

const NORMAL: Course['phases'] = [
  ['up', 5],
  ['down', 20],
  ['booting', 15],
]
const COURSES: Course[] = [
  { name: 'normal', phases: NORMAL },
  // Back between two polls: it is taken for back after 45 seconds (`BOOT_DELAY`).
  { name: 'never seen down', phases: [['up', 50]] },
  {
    name: 'long',
    phases: [
      ['up', 5],
      ['down', 300],
      ['booting', 180],
    ],
  },
  { name: 'down again while it boots', phases: [...NORMAL, ['down', 20], ['booting', 15]] },
  {
    name: 'never back',
    phases: [
      ['up', 5],
      ['down', 600],
    ],
    gone: true,
  },
  // The privilege for the restart does not include the one for the status.
  { name: 'status denied', phases: NORMAL, status: 'denied' },
  { name: 'status unreadable', phases: NORMAL, status: 'unreadable' },
]
const [normal, unseen] = COURSES as [Course, Course]
const denied = COURSES.find(({ status }) => status === 'denied')!

/** How long the app may take to notice that the firewall is back (s): well over `BOOT_DELAY`. */
const NOTICE = 90

const FAULTS: FaultKind[] = [
  'http500',
  'denied',
  'payload',
  'noAnswer',
  'outage',
  'refused',
  'rejected',
]

const dialogOf = (page: Page, trigger: Trigger) =>
  page.getByRole('dialog', { name: TEXT.power[trigger].title })
const progressOf = (page: Page, trigger: Trigger) =>
  dialogOf(page, trigger).getByText(TEXT.power[trigger].progress)

/** Moves the app's clock on by `seconds`, and lets what it asks meanwhile be answered. */
async function pass(page: Page, api: ReplayApi, seconds: number, each?: () => Promise<void>) {
  // Shorter than the pause between two polls.
  for (let left = seconds; left > 0; left -= 2) {
    await page.clock.runFor(Math.min(left, 2) * 1000)
    await expect.poll(() => api.idle(20), { intervals: [10, 20, 40] }).toBe(true)
    await each?.()
  }
}

/** The page with the buttons, its clock in our hands. */
async function ready(page: Page, course?: Course) {
  await page.clock.install()
  const { api, errors } = await open(page, POWER, ELSEWHERE, HOME)
  if (course?.status) api.firewall.status = course.status
  const { alerts: notices } = await shown(page)
  errors.length = 0
  return { api, errors, notices }
}

async function ask(page: Page, trigger: Trigger) {
  const { button } = TEXT.power[trigger]
  await page.getByRole('button', { name: button }).click()
  await dialogOf(page, trigger).getByRole('button', { name: button }).click()
}

class Findings {
  readonly list: Violation[] = []
  add(oracle: string, detail: unknown) {
    // Said once: a course looks at the page many times.
    if (this.list.some((violation) => violation.oracle === `reboot: ${oracle}`)) return
    this.list.push({ oracle: `reboot: ${oracle}`, detail: JSON.stringify(detail) })
  }
}

const powerWrites = (api: ReplayApi, trigger: Trigger) =>
  api.log.filter(({ path }) => path === `/api/core/system/${trigger}`).length

/** The firewall is up again: the app has noticed, and can be used. */
async function judgeBack(
  page: Page,
  api: ReplayApi,
  trigger: Trigger,
  expected: string,
  found: Findings
) {
  await pass(page, api, NOTICE)
  const { outage, toasts } = await shown(page)
  if (outage !== null) found.add('the overlay goes once the firewall is back', outage)
  if (await dialogOf(page, trigger).isVisible())
    found.add('nothing locks the app once the firewall is back', 'the dialog is still open')
  const at = new URL(page.url()).pathname
  if (at !== expected) found.add('the user is where they belong afterwards', { at, expected })
  if (toasts.length) found.add('no error is told', toasts)
  const sent = powerWrites(api, trigger)
  if (sent !== 1) found.add('it is asked for once', `sent ${sent} times`)
}

for (const trigger of TRIGGERS) {
  for (const course of COURSES) {
    const label = `${POWER} | ${trigger} | ${course.name} | stays`
    test(label, async ({ page }, testInfo) => {
      const { api, errors } = await ready(page, course)
      const found = new Findings()
      await ask(page, trigger)
      await expect(progressOf(page, trigger)).toBeVisible()
      // The dialog tells of it: the app shell's overlay does not cover it.
      const look = async () => {
        const { outage, toasts, alerts } = await shown(page)
        if (outage !== null) found.add('no overlay over the progress', outage)
        if (toasts.length || alerts.length) found.add('no error is told', [...toasts, ...alerts])
        if (!(await progressOf(page, trigger).isVisible()))
          found.add('the progress shows while it lasts', `not while ${api.firewall.phase}`)
      }
      for (const [phase, seconds] of course.phases) {
        api.firewall.phase = phase
        // Never seen down, it is back when the app decides so.
        await pass(page, api, seconds, course === unseen ? undefined : look)
      }
      if (!course.gone) {
        api.firewall.phase = 'up'
        await judgeBack(page, api, trigger, HOME, found)
        if (found.list.length === 0) {
          // Told once: it does not take the user back to the dashboard again.
          await visit(page, ELSEWHERE)
          await judgeBack(page, api, trigger, ELSEWHERE, found)
        }
      }
      const uncaught = errors.filter((line) => line.startsWith('uncaught'))
      if (uncaught.length) found.add('no uncaught error', uncaught)
      if (found.list.length) await saveEvidence(page, evidenceOf(label))
      await report(testInfo, { name: POWER, kind: course.name }, found.list)
    })
  }

  // The dialog is locked, and holds Back too (Vuetify's `persistent`).
  test(`${POWER} | ${trigger} | normal | goes back`, async ({ page }, testInfo) => {
    const { api } = await ready(page)
    const found = new Findings()
    await visit(page, ELSEWHERE)
    await visit(page, POWER)
    await ask(page, trigger)
    await expect(progressOf(page, trigger)).toBeVisible()
    await page.evaluate(() => history.back())
    for (const [phase, seconds] of normal.phases) {
      api.firewall.phase = phase
      await pass(page, api, seconds)
      if (!(await progressOf(page, trigger).isVisible()))
        found.add('the progress shows while it lasts', `not while ${phase}`)
    }
    api.firewall.phase = 'up'
    await judgeBack(page, api, trigger, HOME, found)
    if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
    await report(testInfo, { name: POWER, kind: 'back' }, found.list)
  })

  // The way out of a dialog that stays.
  test(`${POWER} | ${trigger} | status denied | reloads`, async ({ page }, testInfo) => {
    const { api } = await ready(page, denied)
    const found = new Findings()
    await ask(page, trigger)
    await expect(progressOf(page, trigger)).toBeVisible()
    for (const [phase, seconds] of denied.phases) {
      api.firewall.phase = phase
      await pass(page, api, seconds)
    }
    api.firewall.phase = 'up'
    await page.reload()
    await judgeBack(page, api, trigger, POWER, found)
    if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
    await report(testInfo, { name: POWER, kind: 'reloads' }, found.list)
  })

  // The browser's reload while the firewall boots: the app no longer knows that it asked.
  test(`${POWER} | ${trigger} | normal | reloads`, async ({ page }, testInfo) => {
    const { api } = await ready(page)
    const found = new Findings()
    await ask(page, trigger)
    await expect(progressOf(page, trigger)).toBeVisible()
    api.firewall.phase = 'down'
    await pass(page, api, 20)
    api.firewall.phase = 'booting'
    await page.reload()
    await pass(page, api, 15)
    if ((await page.getByText(BOOTING_SAYS).count()) === 0)
      found.add('a page that is loaded meanwhile says that it boots', 'no banner')
    api.firewall.phase = 'up'
    await judgeBack(page, api, trigger, POWER, found)
    if (await page.getByText(BOOTING_SAYS).first().isVisible())
      found.add('the banner goes once it has booted', 'it is still there')
    if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
    await report(testInfo, { name: POWER, kind: 'reloads' }, found.list)
  })

  for (const kind of FAULTS) {
    const label = `${POWER} | ${trigger} | request | ${kind}`
    test(label, async ({ page }, testInfo) => {
      const { api, errors } = await open(page, POWER)
      const { alerts: notices } = await shown(page)
      errors.length = 0
      const violations: Violation[] = []
      const mark = api.log.length
      api.fault = { kind, target: 'writes' }
      await ask(page, trigger)
      const stuck = await failed(page, api, kind, violations)
      const under = await shown(page)
      const alerts = withoutNotices(under.alerts, notices)
      violations.push(
        ...judgeAction({
          kind,
          shown: { ...under, alerts },
          stuck,
          errors: [...errors],
          sent: api.writes(mark).map(({ path }) => path),
          stateKept: !(await dialogOf(page, trigger).isVisible()),
          pendingKept: true,
        })
      )
      // The firewall's own message stands alone (`failure` in lib/apiErrors).
      const { error } = TEXT.power[trigger]
      const told = [...alerts, ...under.toasts]
      if (kind !== 'refused' && !told.some((text) => text.includes(error)))
        violations.push({ oracle: 'action: it says what failed', detail: error })
      if (violations.length) await saveEvidence(page, evidenceOf(label))

      // It can be tried again, and is followed then.
      api.fault = null
      await settle(page, api)
      await ask(page, trigger)
      await expect(progressOf(page, trigger)).toBeVisible()
      await report(testInfo, { name: POWER, kind }, violations)
    })
  }

  // The firewall goes down before its answer is out: the request fails, and it restarts all the same.
  test(`${POWER} | ${trigger} | request | answer lost`, async ({ page }, testInfo) => {
    const { api } = await ready(page)
    const found = new Findings()
    api.fault = { kind: 'noAnswer', target: 'writes' }
    await ask(page, trigger)
    api.firewall.phase = 'down'
    await pass(page, api, 20)
    if ((await shown(page)).outage === null)
      found.add('an outage shows the overlay', 'no overlay while it is down')
    api.fault = null
    api.firewall.phase = 'booting'
    await pass(page, api, 15)
    api.firewall.phase = 'up'
    await pass(page, api, NOTICE)
    const { outage } = await shown(page)
    if (outage !== null) found.add('the overlay goes once the firewall is back', outage)
    if (await dialogOf(page, trigger).isVisible())
      found.add('nothing locks the app once the firewall is back', 'the dialog is still open')
    const sent = powerWrites(api, trigger)
    if (sent !== 1) found.add('it is asked for once', `sent ${sent} times`)
    if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
    await report(testInfo, { name: POWER, kind: 'answer lost' }, found.list)
  })
}
