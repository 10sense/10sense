import { expect, test, type Page, type TestInfo } from '@playwright/test'
import type { Fault, FaultKind, ReplayApi } from './api'
import { report } from './cases'
import { Findings, pass } from './courses'
import { jobOf, OFFERED, type FirewallModel, type Job } from './firewallModel'
import { UNCAUGHT } from './oracles'
import { settle, shown, TEXT, visit } from './page'
import { evidenceOf, open, saveEvidence, withoutNotices } from './session'

const UPDATES = '/settings/updates'
const STATUS = `${UPDATES}/status`
const PLUGINS = `${UPDATES}/plugins`
const PACKAGES = `${UPDATES}/packages`
const AUDIT = `${UPDATES}/audit`
const ELSEWHERE = '/firewall/groups'

const { job: SAYS, status: TAB, audit: AUDITS, packages, plugins } = TEXT.updates

/** An action that starts a firmware job. */
interface Action {
  job: Job
  page: string
  recording: string
  /** Before the page opens. */
  prepare?(firewall: FirewallModel): void
  /** The button that starts it, or opens the menu it is in: disabled while a job runs. */
  button: string
  /** What is pressed next: in the menu, or to confirm. */
  then?: { role: 'menuitem' | 'button'; name: string }
  /** The button goes with what it offered. */
  once?: boolean
}

const audit = (job: Job, name: string): Action => ({
  job,
  page: AUDIT,
  recording: AUDIT,
  button: AUDITS.run,
  then: { role: 'menuitem', name },
})
const HEALTH = audit('health', AUDITS.actions.health)
const proceed = (name = TEXT.proceed): Action['then'] => ({ role: 'button', name })

const PLUGIN = 'os-acme-client'
const PACKAGE = 'bash'
const to = (text: string) => text.replace('{version}', OFFERED)

const ACTIONS: Action[] = [
  { job: 'check', page: STATUS, recording: STATUS, button: TAB.check },
  {
    job: 'update',
    page: `${STATUS}/update`,
    recording: STATUS,
    prepare: (firewall) => (firewall.updates = 'offered'),
    button: to(TAB.actions.update_to),
    then: proceed(),
    once: true,
  },
  {
    job: 'upgrade',
    page: `${STATUS}/update`,
    recording: STATUS,
    prepare: (firewall) => (firewall.updates = 'upgrade'),
    button: to(TAB.actions.upgrade_to),
    then: proceed(),
    once: true,
  },
  audit('cleanup', AUDITS.actions.cleanup),
  audit('connection', AUDITS.actions.connection),
  HEALTH,
  audit('audit', AUDITS.actions.security),
  {
    job: 'sync_plugins',
    page: PLUGINS,
    recording: PLUGINS,
    prepare: (firewall) => (firewall.missing = PLUGIN),
    button: plugins.conflicts.resolve,
    then: proceed(plugins.conflicts.resolve_confirm.proceed),
  },
  {
    job: 'resync_plugins',
    page: PLUGINS,
    recording: PLUGINS,
    prepare: (firewall) => (firewall.missing = PLUGIN),
    button: plugins.conflicts.reset,
    then: proceed(plugins.conflicts.reset_confirm.proceed),
  },
  {
    job: 'install',
    page: `${PLUGINS}/edit/${PLUGIN}`,
    recording: PLUGINS,
    button: plugins.actions.install,
  },
  {
    job: 'remove',
    page: `${PLUGINS}/edit/os-10sense`,
    recording: PLUGINS,
    button: plugins.actions.uninstall,
    then: proceed(),
  },
  {
    job: 'reinstall',
    page: `${PACKAGES}/edit/${PACKAGE}`,
    recording: PACKAGES,
    button: packages.actions.reinstall,
    then: proceed(packages.actions.reinstall_confirm.proceed),
  },
  {
    job: 'lock',
    page: `${PACKAGES}/edit/${PACKAGE}`,
    recording: PACKAGES,
    button: packages.actions.lock,
  },
  {
    job: 'unlock',
    page: `${PACKAGES}/edit/${PACKAGE}`,
    recording: PACKAGES,
    prepare: (firewall) => (firewall.locked = PACKAGE),
    button: packages.actions.unlock,
  },
]

const buttonOf = (page: Page, { button }: Action) =>
  page.getByRole('button', { name: button, exact: true })

async function press(page: Page, action: Action) {
  await buttonOf(page, action).click()
  if (!action.then) return
  const { role, name } = action.then
  // The confirmation, not the drawer that its button is in.
  const box = role === 'button' ? page.getByRole('dialog').filter({ hasText: TEXT.cancel }) : page
  await box.getByRole(role, { name, exact: true }).last().click()
}

/** The action's page, with its clock in our hands; `before` it opens. */
async function ready(page: Page, action: Action, before?: (api: ReplayApi) => void) {
  await page.clock.install()
  const { api, errors } = await open(page, action.recording, ELSEWHERE)
  api.firewall.starts = 'job'
  action.prepare?.(api.firewall)
  before?.(api)
  await visit(page, action.page)
  await pass(page, api, 2)
  const { alerts: notices } = await shown(page)
  errors.length = 0
  return { api, errors, notices, found: new Findings('job') }
}

/** The jobs asked for. */
const asked = (api: ReplayApi) =>
  api.writes().flatMap(({ path }) => (jobOf(path) ? [jobOf(path)] : []))

const FETCHING = 'Fetching fuzz'

const says = async (page: Page, text: string) => (await page.getByText(text).count()) > 0

/** What the page has to say of a job. */
interface Expected {
  /** Of its state: `null` when it has nothing to say. */
  state: keyof typeof SAYS.status | null
  /** Its output shows, which has this in it. */
  output?: string
  /** What went wrong. */
  error?: string
  /** The jobs asked for so far. */
  jobs: Job[]
  overlay?: boolean
}

async function judge(
  page: Page,
  api: ReplayApi,
  action: Action,
  notices: string[],
  found: Findings,
  when: string,
  { state, output, error, jobs, overlay = false }: Expected
) {
  // The overlay fades in the browser's time, not the app's.
  await expect
    .poll(async () => (await shown(page)).outage !== null, { timeout: 3000 })
    .toBe(overlay)
    .catch(() => undefined)
  const { alerts, toasts, outage } = await shown(page)
  const busy = state === 'starting' || state === 'running'
  const add = (rule: string, detail: unknown) => found.add(`${rule} (${when})`, detail)

  if ((outage !== null) !== overlay)
    add(overlay ? 'the overlay shows' : 'no overlay over a job', outage)
  for (const [name, text] of Object.entries(SAYS.status))
    if ((await says(page, text)) !== (name === state))
      add('the page says how the job stands', name === state ? `not "${text}"` : text)
  if (output && !(await says(page, output))) add('the output shows', `not "${output}"`)
  // The tab under a drawer says it too, for screen readers only.
  const told = [...new Set(withoutNotices(alerts, notices))]
  if (error ? told.length !== 1 || !told[0]!.includes(error) : told.length > 0)
    add('it says what went wrong, and only that', { expected: error ?? null, told })
  if (toasts.length) add('no toast', toasts)
  const sent = asked(api)
  if (JSON.stringify(sent) !== JSON.stringify(jobs))
    add('a job is asked for once', { expected: jobs, sent })
  const button = buttonOf(page, action)
  // Covered by the overlay, it is out of reach anyway.
  if (!overlay && !(action.once && state === 'done')) {
    const enabled = await button.isEnabled({ timeout: 1000 }).catch(() => null)
    if (enabled !== !busy)
      add(busy ? 'no other job can be started meanwhile' : 'another job can be started', enabled)
  }
}

async function done(
  page: Page,
  testInfo: TestInfo,
  action: Action,
  kind: string,
  errors: string[],
  found: Findings
) {
  const uncaught = errors.filter((line) => line.startsWith(UNCAUGHT))
  if (uncaught.length) found.add('no uncaught error', uncaught)
  if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))
  await report(testInfo, { name: action.page, kind }, found.list)
}

for (const action of ACTIONS) {
  test(`${action.page} | ${action.job} | runs`, async ({ page }, testInfo) => {
    const { api, errors, notices, found } = await ready(page, action)
    const look = (when: string, expected: Expected) =>
      judge(page, api, action, notices, found, when, expected)
    const jobs = [action.job]
    await press(page, action)
    await pass(page, api, 4)
    api.firewall.write(`${FETCHING}\n`)
    await pass(page, api, 6)
    // The Updates tab shows no output of a check before it has failed.
    await look('while it runs', { state: 'running', output: FETCHING, jobs })
    api.firewall.end()
    await pass(page, api, 10)
    const output = action.job === 'check' ? undefined : FETCHING
    await look('at its end', { state: 'done', output, jobs })
    await done(page, testInfo, action, 'runs', errors, found)
  })
}

/** A course of the job once it was asked for; the page is judged after it, and another job started. */
interface Course {
  name: string
  /** What the firewall makes of the request. */
  starts?: FirewallModel['starts']
  /** How the request itself fails. */
  fault?: Fault
  run?(
    page: Page,
    api: ReplayApi,
    look: (when: string, is: Expected) => Promise<void>
  ): Promise<void>
  after: Omit<Expected, 'jobs'>
}

const JOBS: Job[] = ['health']
const at = (path: string, kind: FaultKind): Fault => ({
  kind,
  target: { method: 'GET', path: `/api/core/firmware/${path}` },
})

const runs = async (page: Page, api: ReplayApi) => {
  await pass(page, api, 4)
  api.firewall.write(`${FETCHING}\n`)
  await pass(page, api, 6)
}
const ends = async (page: Page, api: ReplayApi) => {
  api.firewall.end()
  await pass(page, api, 12)
}

const COURSES: Course[] = [
  {
    name: 'never starts',
    starts: 'nothing',
    async run(page, api, look) {
      await pass(page, api, 10)
      await look('while it waits', { state: 'starting', jobs: JOBS })
      await pass(page, api, 80)
    },
    after: { state: null, error: SAYS.errors.not_started },
  },
  {
    name: 'another gets in first',
    starts: 'other',
    async run(page, api, look) {
      await runs(page, api)
      const error = SAYS.errors.other_job
      await look('while it runs', { state: 'running', output: FETCHING, error, jobs: JOBS })
      await ends(page, api)
    },
    after: { state: 'done', output: FETCHING, error: SAYS.errors.other_job },
  },
  {
    name: 'the web GUI restarts',
    async run(page, api, look) {
      await runs(page, api)
      api.fault = { kind: 'outage' }
      await pass(page, api, 6)
      await look('while it is away', { state: 'running', output: FETCHING, jobs: JOBS })
      api.fault = null
      await pass(page, api, 8)
      await ends(page, api)
    },
    after: { state: 'done', output: FETCHING },
  },
  {
    name: 'the firewall is away for a minute',
    async run(page, api, look) {
      await runs(page, api)
      api.fault = { kind: 'outage' }
      await pass(page, api, 60)
      await look('while it is away', { state: 'running', jobs: JOBS, overlay: true })
      api.fault = null
      await pass(page, api, 10)
      await ends(page, api)
    },
    after: { state: 'done', output: FETCHING },
  },
  {
    name: 'ends while the firewall is away',
    async run(page, api) {
      await runs(page, api)
      api.fault = { kind: 'outage' }
      await pass(page, api, 30)
      api.firewall.end()
      api.fault = null
      await pass(page, api, 12)
    },
    after: { state: 'done', output: FETCHING },
  },
  {
    name: 'the firewall stays away',
    async run(page, api) {
      await runs(page, api)
      api.fault = { kind: 'outage' }
      await pass(page, api, 2200)
      api.fault = null
      api.firewall.end()
      await pass(page, api, 20)
    },
    after: { state: null, error: SAYS.errors.lost },
  },
  {
    name: 'the log cannot be read for long',
    async run(page, api, look) {
      await runs(page, api)
      api.fault = at('upgradestatus', 'http500')
      await pass(page, api, 60)
      await look('while it cannot', { state: 'running', output: FETCHING, jobs: JOBS })
      // Longer than the app waits for it (MAX_SILENT_POLLS in stores/job.ts).
      await pass(page, api, 1600)
      api.fault = null
      api.firewall.end()
      await pass(page, api, 10)
    },
    after: { state: null, output: FETCHING, error: SAYS.errors.lost },
  },
  {
    name: 'the log may not be read',
    async run(page, api) {
      await runs(page, api)
      api.fault = at('upgradestatus', 'denied')
      await pass(page, api, 10)
      api.fault = null
      api.firewall.end()
    },
    after: { state: null, output: FETCHING, error: SAYS.errors.status },
  },
  {
    name: 'dies without a word',
    async run(page, api) {
      await runs(page, api)
      api.firewall.end('')
      await pass(page, api, 60)
    },
    after: { state: null, output: FETCHING, error: SAYS.errors.interrupted },
  },
  {
    name: 'the log is lost',
    async run(page, api) {
      await runs(page, api)
      api.firewall.job = null
      await pass(page, api, 60)
    },
    after: { state: null, error: SAYS.errors.result_unknown },
  },
  {
    name: 'a later job replaces the log',
    async run(page, api) {
      await runs(page, api)
      api.firewall.run('cleanup')
      await pass(page, api, 10)
      api.firewall.end()
      await pass(page, api, 10)
    },
    after: { state: null, error: SAYS.errors.result_unknown },
  },
  {
    name: 'silent for long',
    async run(page, api, look) {
      await runs(page, api)
      // It holds the lock: it is still at work, however long that takes.
      await pass(page, api, 900)
      await look('while it is silent', { state: 'running', output: FETCHING, jobs: JOBS })
      await ends(page, api)
    },
    after: { state: 'done', output: FETCHING },
  },
  {
    name: 'the page is left and opened again',
    async run(page, api, look) {
      await runs(page, api)
      await visit(page, ELSEWHERE)
      await pass(page, api, 10)
      await visit(page, AUDIT)
      await pass(page, api, 6)
      await look('back on the page', { state: 'running', output: FETCHING, jobs: JOBS })
      await ends(page, api)
    },
    after: { state: 'done', output: FETCHING },
  },
  {
    name: 'ends while the page is left',
    async run(page, api) {
      await runs(page, api)
      await visit(page, ELSEWHERE)
      await ends(page, api)
      await visit(page, AUDIT)
      await pass(page, api, 10)
    },
    after: { state: 'done', output: FETCHING },
  },
  {
    name: 'the browser reloads',
    async run(page, api, look) {
      await runs(page, api)
      await page.reload()
      await pass(page, api, 10)
      await look('after it', { state: 'running', output: FETCHING, jobs: JOBS })
      await ends(page, api)
    },
    after: { state: 'done', output: FETCHING },
  },
  // The request itself. Refused, nothing has begun.
  ...(['denied', 'refused', 'rejected'] as const).map(
    (kind): Course => ({
      name: `request ${kind}`,
      fault: { kind, target: 'writes' },
      run: async (page, api) => {
        await pass(page, api, 10)
        api.fault = null
      },
      after: {
        state: null,
        error: {
          denied: SAYS.errors.start,
          refused: 'fuzz: the firewall says no',
          rejected: SAYS.errors.not_started,
        }[kind],
      },
    })
  ),
  // Without a useful answer it may have begun: the log tells.
  ...(['http500', 'payload', 'noAnswer'] as const).flatMap((kind): Course[] => [
    {
      name: `request ${kind}, nothing started`,
      fault: { kind, target: 'writes' },
      async run(page, api) {
        await pass(page, api, 90)
        api.fault = null
      },
      after: { state: null, error: SAYS.errors.not_started },
    },
    {
      name: `request ${kind}, started all the same`,
      fault: { kind, target: 'writes' },
      async run(page, api) {
        api.firewall.run('health')
        api.fault = null
        await runs(page, api)
        await ends(page, api)
      },
      after: { state: 'done', output: FETCHING },
    },
  ]),
]

for (const { name, starts, fault, run, after } of COURSES) {
  test(`${AUDIT} | course | ${name}`, async ({ page }, testInfo) => {
    const { api, errors, notices, found } = await ready(page, HEALTH)
    const look = (when: string, expected: Expected) =>
      judge(page, api, HEALTH, notices, found, when, expected)
    if (starts) api.firewall.starts = starts
    api.fault = fault ?? null
    await press(page, HEALTH)
    await expect.poll(() => asked(api).length).toBe(1)
    await run?.(page, api, look)
    await look('afterwards', { ...after, jobs: JOBS })
    if (found.list.length) await saveEvidence(page, evidenceOf(testInfo.title))

    // Another job works, and nothing is left of this one.
    api.firewall.starts = 'job'
    await press(page, HEALTH)
    await runs(page, api)
    await ends(page, api)
    await look('another one', { state: 'done', output: FETCHING, jobs: [...JOBS, ...JOBS] })
    await done(page, testInfo, HEALTH, name, errors, found)
  })
}

test(`${AUDIT} | course | another job runs already`, async ({ page }, testInfo) => {
  const { api, errors, notices, found } = await ready(page, HEALTH)
  const look = (when: string, expected: Expected) =>
    judge(page, api, HEALTH, notices, found, when, expected)
  api.firewall.run('cleanup')
  await press(page, HEALTH)
  await runs(page, api)
  const error = SAYS.errors.other_job
  await look('while it runs', { state: 'running', output: FETCHING, error, jobs: [] })
  await ends(page, api)
  await look('at its end', { state: 'done', output: FETCHING, error, jobs: [] })
  await done(page, testInfo, HEALTH, 'locked', errors, found)
})

for (const kind of ['http500', 'denied', 'payload', 'noAnswer', 'outage'] as const)
  test(`${AUDIT} | course | the lock cannot be asked | ${kind}`, async ({ page }, testInfo) => {
    const { api, errors, notices, found } = await ready(page, HEALTH)
    api.fault = kind === 'outage' ? { kind } : at('running', kind)
    await press(page, HEALTH)
    await pass(page, api, 10)
    api.fault = null
    await pass(page, api, 20)
    // Not started later, long after the user asked for it.
    await judge(page, api, HEALTH, notices, found, 'afterwards', {
      state: null,
      error: SAYS.errors.start,
      jobs: [],
    })
    await done(page, testInfo, HEALTH, kind, errors, found)
  })

// Each tab opens while another client's job runs.
for (const [tab, action] of [
  [STATUS, ACTIONS[0]!],
  [AUDIT, HEALTH],
  [PLUGINS, ACTIONS.find(({ job }) => job === 'sync_plugins')!],
] as const) {
  test(`${tab} | course | opens while a job runs`, async ({ page }, testInfo) => {
    const { api, errors, notices, found } = await ready(page, action, ({ firewall }) => {
      firewall.run('cleanup')
      firewall.write(`${FETCHING}\n`)
    })
    // What the page says of the job is no notice of its own.
    const own = notices.filter((notice) => !Object.values(SAYS.status).includes(notice))
    await pass(page, api, 6)
    const running: Expected = { state: 'running', output: FETCHING, jobs: [] }
    await judge(page, api, action, own, found, 'while it runs', running)
    await ends(page, api)
    await judge(page, api, action, own, found, 'at its end', { ...running, state: 'done' })
    await done(page, testInfo, action, 'open', errors, found)
  })
}

test(`${AUDIT} | course | opens after a job has ended`, async ({ page }, testInfo) => {
  const { api, errors, notices, found } = await ready(page, HEALTH, ({ firewall }) => {
    firewall.run('cleanup')
    firewall.write(`${FETCHING}\n`)
    firewall.end()
  })
  await pass(page, api, 10)
  expect(await settle(page, api)).toEqual([])
  await judge(page, api, HEALTH, notices, found, 'afterwards', { state: null, jobs: [] })
  if (await says(page, FETCHING)) found.add('nothing shows of a job that is over', FETCHING)
  await done(page, testInfo, HEALTH, 'ended', errors, found)
})
