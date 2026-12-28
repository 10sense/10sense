import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { slug } from './routes'

/** One request and the firewall's answer to it. */
export interface Exchange {
  method: string
  /** Path and query, from `/api`. */
  url: string
  postData: string | null
  status: number
  contentType: string
  body: string
}

/** What a route asked the firewall while it loaded, in order. */
export interface Recording {
  route: string
  recordedAt: string
  /** It had a submit button. A record that belongs to something else is only shown. */
  saves?: boolean
  exchanges: Exchange[]
}

/** Local only (gitignored): the answers hold the firewall's configuration. */
const DIR = join(import.meta.dirname, '..', '.recordings')
const file = (route: string) => join(DIR, `${slug(route)}.json`)

export function saveRecording(recording: Recording) {
  mkdirSync(DIR, { recursive: true })
  writeFileSync(file(recording.route), JSON.stringify(recording, null, 1))
}

export const hasRecording = (route: string) => existsSync(file(route))

const loaded = new Map<string, Recording>()

export function loadRecording(route: string): Recording {
  const known = loaded.get(route)
  if (known) return known
  if (!hasRecording(route)) {
    throw new Error(`No recording of ${route}: run \`pnpm record\` against the dev firewall first`)
  }
  const recording = JSON.parse(readFileSync(file(route), 'utf8')) as Recording
  loaded.set(route, recording)
  return recording
}

/**
 * Whether the record drawer that was recorded can be saved as it is: it has a
 * Save, and the firewall's live check has nothing against the record. It has
 * when the record is gone since the inventory (the firewall answers with an
 * empty one), or was never valid.
 */
export function canSave({ saves, exchanges }: Recording): boolean {
  const refused = exchanges.some(
    ({ url, body }) => /\/validate(_modem)?(\/|$)/.test(url) && body.includes('"validations"')
  )
  return saves !== false && !refused
}

/** A request as a fault aims at it: without its query. */
export interface Target {
  method: string
  path: string
}

export const pathOf = (url: string) => url.split('?')[0]!
/** A path with the times in it (Insight asks for a span of Unix times) made the same on every visit. */
export const stablePath = (path: string) => path.replace(/\/\d{9,}(?=\/|$)/g, '/{time}')
export const targetKey = ({ method, path }: Target) => `${method} ${stablePath(path)}`

/**
 * How often a route asks for `target` while it is watched. Three times or more
 * is taken for a poll: two can be two parts of the page asking once each.
 */
export function isPolled(recording: Recording, target: Target): boolean {
  const key = targetKey(target)
  const asked = recording.exchanges.filter(
    ({ method, url }) => targetKey({ method, path: pathOf(url) }) === key
  )
  return asked.length >= 3
}

/** The distinct requests of `recording` that `shell` does not make too. */
export function ownTargets(recording: Recording, shell: Recording): Target[] {
  const shared = new Set(
    shell.exchanges.map((e) => targetKey({ method: e.method, path: pathOf(e.url) }))
  )
  const seen = new Map<string, Target>()
  for (const { method, url } of recording.exchanges) {
    const target = { method, path: stablePath(pathOf(url)) }
    const key = targetKey(target)
    if (!shared.has(key) && !seen.has(key)) seen.set(key, target)
  }
  return [...seen.values()]
}
