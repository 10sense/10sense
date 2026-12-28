import { expect, test, type Locator, type Page } from '@playwright/test'
import type { FaultKind, ReplayApi } from './api'
import { failed, report } from './cases'
import { BOOTING_SAYS, OFFERED, type Phase } from './firewallModel'
import { judgeAction, UNCAUGHT, type Violation } from './oracles'
import { settle, shown, TEXT, visit } from './page'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'

const POWER = '/power'
const BACKUPS = '/settings/backup/backups'
const UPDATES = '/settings/updates/status'
/** Where a restart is not asked for. */
const ELSEWHERE = '/firewall/groups'
const HOME = '/dashboard'

/** What restarts the firewall, and how the page tells of it. */
interface Trigger {
  name: string
  /** The page it is asked for on, the route whose recording that page needs, and where it leaves the user. */
  page: string
  recording: string
  home: string
  /** The request that asks for it, */
  request: string
  /** and the start of what is told when it fails. */
  error: string
  /** Before the page opens. */
  prepare?(api: ReplayApi): void
  ask(page: Page): Promise<void>
  /** From when the firewall accepted until it restarts. */
  begin?(page: Page, api: ReplayApi): Promise<void>
  /** What tells that it restarts, */
  progress(page: Page): Locator
  /** and in which phases it has to. */
  during: Phase[]
  /** It cannot be closed, and holds the user on the page. */
  locked: boolean
}

const power = (action: 'reboot' | 'halt'): Trigger => {
  const { title, button, progress, error } = TEXT.power[action]
  const dialog = (page: Page) => page.getByRole('dialog', { name: title })
  return {
    name: action,
    page: POWER,
    recording: POWER,
    home: HOME,
    request: `/api/core/system/${action}`,
    error,
    async ask(page) {
      await page.getByRole('button', { name: button }).click()
      await dialog(page).getByRole('button', { name: button }).click()
    },
    progress: (page) => dialog(page).getByText(progress),
    during: ['up', 'down', 'booting'],
    locked: true,
  }
}

const restore: Trigger = {
  name: 'restore',
  page: BACKUPS,
  recording: BACKUPS,
  home: BACKUPS,
  request: '/api/tensense/backup/restore',
  error: TEXT.restore.errors.run,
  async ask(page) {
    // Made up, and it goes no further than the replay.
    await page.getByLabel(TEXT.restore.fields.file.label, { exact: true }).setInputFiles({
      name: 'fuzz.xml',
      mimeType: 'text/xml',
      buffer: Buffer.from('<?xml version="1.0"?><opnsense/>'),
    })
    await page.getByRole('button', { name: TEXT.restore.submit }).click()
    await page
      .getByRole('dialog', { name: TEXT.restore.confirm.title })
      .getByRole('button', { name: TEXT.restore.confirm.proceed })
      .click()
  },
  progress: (page) => page.getByText(TEXT.restore.result.rebooting),
  during: ['up', 'down', 'booting'],
  locked: false,
}

const updateLabel = TEXT.updates.status.actions.update_to.replace('{version}', OFFERED)
const update: Trigger = {
  name: 'update',
  page: `${UPDATES}/update`,
  recording: UPDATES,
  home: UPDATES,
  request: '/api/core/firmware/update',
  error: TEXT.updates.job.errors.start,
  prepare: (api) => (api.firewall.updates = 'offered'),
  async ask(page) {
    await page.getByRole('button', { name: updateLabel }).click()
    await page
      .getByRole('dialog', { name: TEXT.updates.status.confirm.title })
      .getByRole('button', { name: TEXT.proceed })
      .click()
  },
  async begin(page, api) {
    await pass(page, api, 10)
    api.firewall.write('Fetching packages\n')
    await pass(page, api, 10)
    // The marker, 5 seconds before it goes down (`output_reboot`).
    api.firewall.write('***REBOOT***\n')
    await pass(page, api, 4)
  },
  progress: (page) =>
    page
      .getByRole('dialog', { name: TEXT.updates.job.titles.update })
      .getByText(TEXT.updates.job.status.rebooting),
  // Over once the job's log is gone, which booting clears (stores/job.ts).
  during: ['down'],
  locked: true,
}

const TRIGGERS = [power('reboot'), power('halt'), restore, update]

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
const normal: Course = { name: 'normal', phases: NORMAL }
/** Back between two polls: it is taken for back after 45 seconds (`BOOT_DELAY`). */
const unseen: Course = { name: 'never seen down', phases: [['up', 50]] }
const long: Course = {
  name: 'long',
  phases: [
    ['up', 5],
    ['down', 300],
    ['booting', 180],
  ],
}
const again: Course = {
  name: 'down again while it boots',
  phases: [...NORMAL, ['down', 20], ['booting', 15]],
}
const gone: Course = {
  name: 'never back',
  phases: [
    ['up', 5],
    ['down', 600],
  ],
  gone: true,
}
/** The privilege for the restart does not include the one for the status. */
const denied: Course = { name: 'status denied', phases: NORMAL, status: 'denied' }
const unreadable: Course = { name: 'status unreadable', phases: NORMAL, status: 'unreadable' }
const COURSES = [normal, unseen, long, again, gone, denied, unreadable]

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

/** Moves the app's clock on by `seconds`, and lets what it asks meanwhile be answered. */
async function pass(page: Page, api: ReplayApi, seconds: number, each?: () => Promise<void>) {
  // Shorter than the pause between two polls.
  for (let left = seconds; left > 0; left -= 2) {
    await page.clock.runFor(Math.min(left, 2) * 1000)
    await expect.poll(() => api.idle(20), { intervals: [10, 20, 40] }).toBe(true)
    await each?.()
  }
}

class Findings {
  readonly list: Violation[] = []
  add(oracle: string, detail: unknown) {
    // Said once: a course looks at the page many times.
    if (this.list.some((violation) => violation.oracle === `reboot: ${oracle}`)) return
    this.list.push({ oracle: `reboot: ${oracle}`, detail: JSON.stringify(detail) })
  }
}

/** The trigger's page. */
async function ready(page: Page, trigger: Trigger, status?: Course['status']) {
  const { api, errors } = await open(page, trigger.recording, ELSEWHERE, HOME, POWER)
  trigger.prepare?.(api)
  if (status) api.firewall.status = status
  // From another page, for Back to have one.
  await visit(page, ELSEWHERE)
  await visit(page, trigger.page)
  expect(await settle(page, api), 'the replay itself does not settle').toEqual([])
  const { alerts: notices } = await shown(page)
  errors.length = 0
  return { api, errors, notices }
}

/** The restart is asked for and accepted, with the page's clock in our hands. */
async function restarting(page: Page, trigger: Trigger, status?: Course['status']) {
  await page.clock.install()
  const opened = await ready(page, trigger, status)
  await trigger.ask(page)
  await trigger.begin?.(page, opened.api)
  await expect(trigger.progress(page)).toBeVisible()
  return { ...opened, found: new Findings() }
}

const asked = (api: ReplayApi, { request }: Trigger) =>
  api.log.filter(({ path }) => path === request).length

/** The firewall is up again: the app has noticed, and can be used. */
async function judgeBack(
  page: Page,
  api: ReplayApi,
  trigger: Trigger,
  expected: string,
  found: Findings,
  notices: string[] = []
) {
  await pass(page, api, NOTICE)
  // "Reconnected" fades out in the browser's time, not the app's.
  await expect
    .poll(async () => (await shown(page)).outage, { timeout: 3000 })
    .toBeNull()
    .catch(() => undefined)
  const { outage, toasts, alerts } = await shown(page)
  if (outage !== null) found.add('the overlay goes once the firewall is back', outage)
  if (await trigger.progress(page).isVisible())
    found.add(
      trigger.locked
        ? 'nothing locks the app once the firewall is back'
        : 'the page no longer says that it restarts',
      'the progress still shows'
    )
  const at = new URL(page.url()).pathname
  if (at !== expected) found.add('the user is where they belong afterwards', { at, expected })
  // The banner has a rule of its own.
  if (alerts.includes(BOOTING_SAYS))
    found.add('the banner goes once it has booted', 'it is still there')
  const told = [...toasts, ...withoutNotices(alerts, [...notices, BOOTING_SAYS])]
  if (told.length) found.add('no error is told', told)
  const sent = asked(api, trigger)
  if (sent !== 1) found.add('it is asked for once', `sent ${sent} times`)

  // Another outage, which nobody asked for: the restart is no longer what explains it.
  api.firewall.phase = 'down'
  await pass(page, api, 45)
  const { outage: later } = await shown(page)
  if (!later?.includes(TEXT.outageTitle)) found.add('a later outage is told as one', later)
  api.firewall.phase = 'up'
  await pass(page, api, 15)
}

async function done(
  page: Page,
  testInfo: Parameters<typeof report>[0],
  trigger: Trigger,
  kind: string,
  found: Findings
) {
  if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
  await report(testInfo, { name: trigger.page, kind }, found.list)
}

for (const trigger of TRIGGERS) {
  const name = (...parts: string[]) => [trigger.page, trigger.name, ...parts].join(' | ')

  for (const course of COURSES) {
    // The check that follows an update is cut off by the second one: another matter.
    if (trigger === update && course === again) continue
    test(name(course.name, 'stays'), async ({ page }, testInfo) => {
      const { api, errors, notices, found } = await restarting(page, trigger, course.status)
      if (course === unseen) api.firewall.job = null
      const look = async () => {
        const { outage, toasts, alerts } = await shown(page)
        const told = await trigger.progress(page).isVisible()
        // The page tells of it: the app shell's overlay does not cover it.
        if (outage !== null && told) found.add('no overlay over the progress', outage)
        const left = [...toasts, ...withoutNotices(alerts, [...notices, BOOTING_SAYS])]
        if (left.length) found.add('no error is told', left)
        if (!told && trigger.during.includes(api.firewall.phase))
          found.add('the progress shows while it lasts', `not while ${api.firewall.phase}`)
      }
      for (const [phase, seconds] of course.phases) {
        api.firewall.phase = phase
        // Never seen down, it is back when the app decides so.
        await pass(page, api, seconds, course === unseen ? undefined : look)
      }
      if (!course.gone) {
        api.firewall.phase = 'up'
        await judgeBack(page, api, trigger, trigger.home, found, notices)
        if (found.list.length === 0) {
          // Told once: it does not take the user back again.
          await visit(page, ELSEWHERE)
          await judgeBack(page, api, trigger, ELSEWHERE, found)
        }
      }
      if (trigger === update) {
        // It reads what is left to do, once.
        const checks = api.log.filter(({ path }) => path === '/api/core/firmware/check').length
        if (checks !== (course.gone ? 0 : 1)) found.add('one check follows an update', checks)
      }
      const uncaught = errors.filter((line) => line.startsWith(UNCAUGHT))
      if (uncaught.length) found.add('no uncaught error', uncaught)
      await done(page, testInfo, trigger, course.name, found)
    })
  }

  if (trigger.locked) {
    // The dialog holds Back too (Vuetify's `persistent`).
    test(name('normal', 'goes back'), async ({ page }, testInfo) => {
      const { api, found } = await restarting(page, trigger)
      await page.evaluate(() => history.back())
      for (const [phase, seconds] of normal.phases) {
        api.firewall.phase = phase
        await pass(page, api, seconds)
        if (trigger.during.includes(phase) && !(await trigger.progress(page).isVisible()))
          found.add('the progress shows while it lasts', `not while ${phase}`)
      }
      api.firewall.phase = 'up'
      await judgeBack(page, api, trigger, trigger.home, found)
      await done(page, testInfo, trigger, 'back', found)
    })
  } else {
    for (const course of [normal, unseen, denied])
      test(name(course.name, 'leaves'), async ({ page }, testInfo) => {
        const { api, found } = await restarting(page, trigger, course.status)
        await visit(page, ELSEWHERE)
        for (const [phase, seconds] of course.phases) {
          api.firewall.phase = phase
          await pass(page, api, seconds)
          const { outage } = await shown(page)
          if (phase === 'down' && !outage?.includes(TEXT.outageRestarting))
            found.add('elsewhere the overlay says that it restarts', outage)
        }
        api.firewall.phase = 'up'
        await judgeBack(page, api, trigger, ELSEWHERE, found)
        await done(page, testInfo, trigger, course.name, found)
      })

    test(name('normal', 'comes back to the page'), async ({ page }, testInfo) => {
      const { api, found } = await restarting(page, trigger)
      await visit(page, ELSEWHERE)
      await visit(page, trigger.page)
      for (const [phase, seconds] of normal.phases) {
        api.firewall.phase = phase
        await pass(page, api, seconds)
        const { outage } = await shown(page)
        const told = await trigger.progress(page).isVisible()
        if (phase === 'down' && !told && !outage?.includes(TEXT.outageRestarting))
          found.add('the page or the overlay says that it restarts', outage)
      }
      api.firewall.phase = 'up'
      await judgeBack(page, api, trigger, trigger.home, found)
      await done(page, testInfo, trigger, 'returns', found)
    })
  }

  // The browser's reload while the firewall boots: the app no longer knows that it asked.
  test(name('normal', 'reloads'), async ({ page }, testInfo) => {
    const { api, found } = await restarting(page, trigger)
    api.firewall.phase = 'down'
    await pass(page, api, 20)
    const at = new URL(page.url()).pathname
    api.firewall.phase = 'booting'
    await page.reload()
    await pass(page, api, 15)
    if ((await page.getByText(BOOTING_SAYS).count()) === 0)
      found.add('a page that is loaded meanwhile says that it boots', 'no banner')
    api.firewall.phase = 'up'
    await judgeBack(page, api, trigger, at, found)
    await done(page, testInfo, trigger, 'reloads', found)
  })

  // The way out of a dialog that stays.
  test(name('status denied', 'reloads'), async ({ page }, testInfo) => {
    const { api, found } = await restarting(page, trigger, 'denied')
    for (const [phase, seconds] of denied.phases) {
      api.firewall.phase = phase
      await pass(page, api, seconds)
    }
    api.firewall.phase = 'up'
    await pass(page, api, 10)
    const at = new URL(page.url()).pathname
    await page.reload()
    await judgeBack(page, api, trigger, at, found)
    await done(page, testInfo, trigger, 'reloads', found)
  })

  for (const kind of FAULTS) {
    // A firmware job has no answer it needs: it is looked for (stores/job.ts, `post`). See P4.
    if (trigger === update && !['denied', 'refused', 'rejected'].includes(kind)) continue
    test(name('request', kind), async ({ page }, testInfo) => {
      const { api, errors, notices } = await ready(page, trigger)
      const violations: Violation[] = []
      const mark = api.log.length
      api.fault = { kind, target: 'writes' }
      await trigger.ask(page)
      const stuck = await failed(page, api, kind, violations)
      const under = await shown(page)
      const all = withoutNotices(under.alerts, notices)
      // The tab under the drawer says it too, for screen readers only (`hideJob` in StatusView.vue).
      const alerts = trigger === update ? [...new Set(all)] : all
      const told = [...alerts, ...under.toasts]
      // After a restore without an answer the page says what that means, not why.
      const unconfirmed = trigger === restore && (kind === 'noAnswer' || kind === 'outage')
      violations.push(
        ...judgeAction({
          kind: unconfirmed ? 'rejected' : kind,
          shown: { ...under, alerts },
          stuck,
          errors: [...errors],
          sent: api.writes(mark).map(({ path }) => path),
          stateKept: !(await trigger.progress(page).isVisible()),
          pendingKept: true,
        })
      )
      // The firewall's own message stands alone (`failure` in lib/apiErrors).
      const error = unconfirmed ? TEXT.restore.errors.unconfirmed : trigger.error
      const plain = trigger === update && kind === 'rejected'
      if (kind !== 'refused' && !plain && !told.some((text) => text.includes(error)))
        violations.push({ oracle: 'action: it says what failed', detail: JSON.stringify(told) })
      if (violations.length) await saveEvidence(page, evidenceOf(testInfo.title))

      // It can be tried again.
      api.fault = null
      await settle(page, api)
      const before = asked(api, trigger)
      await trigger.ask(page)
      await expect.poll(() => asked(api, trigger)).toBe(before + 1)
      if (trigger !== update) await expect(trigger.progress(page)).toBeVisible()
      await report(testInfo, { name: trigger.page, kind }, violations)
    })
  }

  // The firewall goes down before its answer is out: the request fails, and it restarts all the same.
  if (trigger !== update)
    test(name('request', 'answer lost'), async ({ page }, testInfo) => {
      await page.clock.install()
      const { api } = await ready(page, trigger)
      const found = new Findings()
      api.fault = { kind: 'noAnswer', target: 'writes' }
      await trigger.ask(page)
      await expect.poll(() => asked(api, trigger)).toBe(1)
      api.firewall.phase = 'down'
      // The check that follows may have come just before: then the next poll finds out.
      await pass(page, api, 45)
      if ((await shown(page)).outage === null)
        found.add('an outage shows the overlay', 'no overlay while it is down')
      api.fault = null
      api.firewall.phase = 'booting'
      await pass(page, api, 15)
      api.firewall.phase = 'up'
      await pass(page, api, NOTICE)
      const { outage } = await shown(page)
      if (outage !== null) found.add('the overlay goes once the firewall is back', outage)
      if (await trigger.progress(page).isVisible())
        found.add('nothing locks the app once the firewall is back', 'the progress still shows')
      const sent = asked(api, trigger)
      if (sent !== 1) found.add('it is asked for once', `sent ${sent} times`)
      await done(page, testInfo, trigger, 'answer lost', found)
    })
}

// The job has written that it reboots, and goes on to its end instead.
test(`${update.page} | update | it cannot reboot`, async ({ page }, testInfo) => {
  const { api, found } = await restarting(page, update)
  api.firewall.write('***DONE***\n')
  api.firewall.job!.locked = false
  await pass(page, api, 20)
  if (await update.progress(page).isVisible())
    found.add('nothing locks the app once the job has ended', 'the progress still shows')
  await judgeBack(page, api, update, update.page, found)
  await done(page, testInfo, update, 'no reboot', found)
})

// Longer than the app waits for it (MAX_SILENT_POLLS in stores/job.ts).
test(`${update.page} | update | given up`, async ({ page }, testInfo) => {
  const { api, found } = await restarting(page, update)
  api.firewall.phase = 'down'
  await pass(page, api, 1400)
  if (await update.progress(page).isVisible())
    found.add('the app gives up on a firewall that is gone', 'the progress still shows')
  const { outage } = await shown(page)
  if (outage === null) found.add('the overlay shows once the progress is gone', 'no overlay')
  api.firewall.phase = 'up'
  await pass(page, api, NOTICE)
  const { alerts, outage: left } = await shown(page)
  if (left !== null) found.add('the overlay goes once the firewall is back', left)
  if (!alerts.some((alert) => alert.includes(TEXT.updates.job.errors.lost)))
    found.add('the page says that the result is unknown', alerts)
  await done(page, testInfo, update, 'given up', found)
})
