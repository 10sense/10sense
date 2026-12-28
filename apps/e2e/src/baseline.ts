import { expect, type BrowserContext } from '@playwright/test'
import type { ReplayApi } from './api'
import { CAUSES, settle, shown, snapshot, visit } from './page'
import { targetKey } from './recording'
import { open } from './session'

/** How often each request was answered as usual, from the log's entry `since` on. */
export function answered(api: ReplayApi, since: number): Map<string, number> {
  const counts = new Map<string, number>()
  for (const sent of api.log.slice(since)) {
    if (sent.fault) continue
    const key = targetKey(sent)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/** A route's page without a fault: what a case is compared with. */
export interface Baseline {
  page: string
  /** Notices the page shows anyway, as that a service is disabled. */
  notices: string[]
  /** How often it asked for what. */
  asked: Map<string, number>
}

/** Taken once per worker. */
const baselines = new Map<string, Baseline>()
export async function baselineOf(route: string, context: BrowserContext): Promise<Baseline> {
  const known = baselines.get(route)
  if (known !== undefined) return known
  // A page of its own: its stores hold nothing of the case's.
  const clean = await context.newPage()
  const { api, errors } = await open(clean, route)
  const mark = api.log.length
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
  const baseline = { page: await snapshot(clean), notices, asked: answered(api, mark) }
  await clean.close()
  baselines.set(route, baseline)
  return baseline
}
