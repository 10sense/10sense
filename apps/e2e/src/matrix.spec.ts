import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { DEV_URL, hasBuild } from './app'
import type { Fault, FaultKind } from './api'
import { judge, judgeRecovery, type Violation } from './oracles'
import { CAUSES, serviceUnknown, settle, settledSnapshot, shown, snapshot, visit } from './page'
import { known } from './known'
import { hasRecording, isPolled, loadRecording, ownTargets, type Target } from './recording'
import { inScope, ROUTES, SHELL_ROUTE } from './routes'
import { evidenceOf, open, overlay, saveEvidence, withoutNotices } from './session'

/** Faults that aim at one request. */
const REQUEST_FAULTS: FaultKind[] = ['http500', 'denied', 'payload', 'noAnswer']

/** What the buttons by a service's page title show the state from. */
const SERVICE_STATUS = /\/service\/status$|^\/api\/core\/service\/search$/

/**
 * When the fault strikes: on the route's `first` load in this page, or on a
 * `reload`, when its stores hold what an earlier visit loaded.
 */
type When = 'first' | 'reload'

interface Case {
  route: string
  kind: FaultKind | 'control'
  target?: Target
  when: When
}

const label = ({ route, kind, target, when }: Case) =>
  [route, when, kind, target && `${target.method} ${target.path.replace('/api', '')}`]
    .filter(Boolean)
    .join(' | ')

function cases(): Case[] {
  if (!hasRecording(SHELL_ROUTE)) return []
  const shell = loadRecording(SHELL_ROUTE)
  return ROUTES.filter(hasRecording).flatMap((route) => {
    const targets = ownTargets(loadRecording(route), shell).filter(({ path }) => inScope(path))
    const whens: When[] = ['first', 'reload']
    return whens.flatMap((when) => [
      { route, kind: 'control' as const, when },
      { route, kind: 'outage' as const, when },
      ...targets.flatMap((target) => REQUEST_FAULTS.map((kind) => ({ route, kind, target, when }))),
    ])
  })
}

const evidenceDir = (fuzzCase: Case) => evidenceOf(label(fuzzCase))

/** A route's page without a fault: what a case is compared with. */
interface Baseline {
  page: string
  /** Notices the page shows anyway, as that a service is disabled. */
  notices: string[]
}

/** Taken once per worker. */
const baselines = new Map<string, Baseline>()
async function baselineOf(route: string, context: BrowserContext): Promise<Baseline> {
  const known = baselines.get(route)
  if (known !== undefined) return known
  // A page of its own: its stores hold nothing of the case's.
  const clean = await context.newPage()
  const { api, errors } = await open(clean, route)
  await visit(clean, route)
  const stuck = await settle(clean, api)
  const last = api.log.slice(-4).map(({ method, url }) => `${method} ${url}`)
  expect(stuck, `the replay itself does not settle (last asked: ${last.join(', ')})`).toEqual([])
  // A notice that stands on the page anyway is no error: one in the error colour is,
  // and so is one that names a failed load's cause.
  const { alerts: notices, errors: red } = await shown(clean)
  const failed = notices.filter(
    (notice) => red.includes(notice) || CAUSES.some((cause) => notice.includes(cause))
  )
  expect(failed, `the replay itself shows an error (${errors.join(' / ')})`).toEqual([])
  expect([...api.unrecorded], 'the replay has no answer').toEqual([])
  const baseline = { page: await snapshot(clean), notices }
  await clean.close()
  baselines.set(route, baseline)
  return baseline
}

test('the app is built', () => {
  expect(!!DEV_URL || hasBuild(), 'run `pnpm build:app` first, or set E2E_BASE_URL').toBe(true)
})

test('every route has a recording', () => {
  const missing = [SHELL_ROUTE, ...ROUTES].filter((path) => !hasRecording(path))
  expect(missing, 'run `pnpm record` against the dev firewall first').toEqual([])
})

for (const fuzzCase of cases()) {
  const { route, kind, target, when } = fuzzCase
  test(label(fuzzCase), async ({ page, context }, testInfo) => {
    const baseline = await baselineOf(route, context)

    const { api, errors } = await open(page, route)
    if (when === 'reload') {
      await visit(page, route)
      await settle(page, api)
      await visit(page, SHELL_ROUTE)
    }

    const fault: Fault | null = kind === 'control' ? null : { kind, target }
    const mark = api.log.length
    errors.length = 0
    api.fault = fault
    await visit(page, route)
    // Under an outage the reads wait, so the page does not settle: the overlay is what to wait for.
    const stuck = kind === 'outage' ? await overlay(page) : await settle(page, api)
    const sent = target ? api.count(target, mark) : 0
    test.skip(!!target && sent === 0, 'the request is not sent on this visit')

    const under = await shown(page)
    let violations: Violation[] = judge({
      kind,
      shown: { ...under, alerts: withoutNotices(under.alerts, baseline.notices) },
      stuck,
      errors: [...errors],
      sent,
      polled: !!target && isPolled(loadRecording(route), target),
    })

    if (target && SERVICE_STATUS.test(target.path) && (await serviceUnknown(page)))
      violations = violations.filter(({ oracle }) => oracle !== 'a failed load is shown in place')

    // What the page looked like under the fault, for whoever judges the finding.
    if (violations.length) await saveEvidence(page, evidenceDir(fuzzCase))

    // The fault goes. After an outage the page continues by itself; otherwise the user comes back to it.
    api.fault = null
    if (kind === 'outage') {
      await expect
        .poll(async () => (await shown(page)).outage, { timeout: 20_000 })
        .toBeNull()
        .catch(() => undefined)
    } else if (kind !== 'control') {
      await visit(page, SHELL_ROUTE)
      await visit(page, route)
    }
    const stuckAfter = await settle(page, api)
    const after = await shown(page)
    violations.push(
      ...judgeRecovery(
        { ...after, alerts: withoutNotices(after.alerts, baseline.notices) },
        stuckAfter,
        await settledSnapshot(page, baseline.page),
        baseline.page
      )
    )

    if (api.unrecorded.size) {
      violations.push({
        oracle: 'harness: every request has a recording',
        detail: [...api.unrecorded].join(', '),
      })
    }
    // What the design accepts is reported, and fails nothing.
    const accepted = violations.filter((violation) => known(violation, route, target))
    const unaccepted = violations.filter((violation) => !accepted.includes(violation))
    await testInfo.attach('violations', {
      body: JSON.stringify(
        { ...fuzzCase, violations: unaccepted, accepted, evidence: evidenceDir(fuzzCase) },
        null,
        1
      ),
      contentType: 'application/json',
    })
    expect(unaccepted).toEqual([])
  })
}
