import type { Page, Request, Route } from '@playwright/test'
import { isRead } from './firewall'
import { COMMAND, FirewallModel, jobOf } from './firewallModel'
import { pathOf, targetKey, type Exchange, type Recording, type Target } from './recording'

/**
 * How a request fails:
 * - `http500`, `denied` (403): the firewall answers with an error;
 * - `payload`: it answers 200 with a body no schema accepts;
 * - `noAnswer`: the request gets no answer while the firewall is up (the probe
 *   answers), so it is the request's own failure;
 * - `outage`: nothing gets an answer.
 *
 * Of a write only:
 * - `refused`: a 500 with the firewall's own message;
 * - `rejected`: a 200 that says it was not saved, and not why;
 * - `invalid`: the same with a message on a field;
 * - `inUse`: of a removal, a 500 that lists what still uses the record.
 */
export type FaultKind =
  | 'http500'
  | 'denied'
  | 'payload'
  | 'noAnswer'
  | 'outage'
  | 'refused'
  | 'rejected'
  | 'invalid'
  | 'inUse'

/** One user of a record, as `checkAndThrowValueInUse` lists it: module, description, reference. */
const USED_BY = 'Fuzz - a record {fuzz.records.1}'

/** What the firewall says of a write that is `refused` or `invalid`. */
export const FIREWALL_SAYS = 'fuzz: the firewall says no'

/** How requests fail in an outage: no answer, this device is offline, or what a server in between says. */
export type OutageBy = 'unreachable' | 'offline' | 502 | 503 | 504

/** What the app asks to find out whether the firewall answers (lib/apiOutage). */
export const PROBE = '/api/diagnostics/system/system_time'

export interface Fault {
  kind: FaultKind
  /** Of an outage; without one, there is no answer. */
  by?: OutageBy
  /** Of an outage: the app's check is not answered before it is over. */
  hold?: boolean
  /**
   * The request that fails, or every write, or only those that apply what is
   * saved; an outage fails every request, from the first such write on.
   */
  target?: Target | 'writes' | 'applies'
  /** The posted text by which `invalid` knows the field that was edited. */
  marker?: string
}

/** What becomes of a request that `ReplayApi.meet` looks at: it fails, or is answered with `body`. */
export type Met = { fault: FaultKind } | { body: string } | undefined

/** A request the app sent, and the fault it met. */
export interface Sent extends Target {
  url: string
  at: number
  fault: FaultKind | null
  /** It would change the firewall: answered here, never from a recording. */
  write: boolean
}

const json = (status: number, body: string) => ({ status, contentType: 'application/json', body })

/**
 * Answers the app's API requests from recordings, so that no request reaches
 * a firewall, and fails those the current `fault` aims at.
 */
export class ReplayApi {
  /** Everything the app sent, in order. */
  readonly log: Sent[] = []
  /** Requests without a recorded answer: the recording is stale or too short. */
  readonly unrecorded = new Set<string>()
  fault: Fault | null = null
  /** How long a write takes to be answered (ms). */
  writeDelay = 0
  /**
   * Looks at each request before it is answered, and may hold it for as long as
   * it likes: meanwhile it is not under way as far as `idle` goes.
   */
  meet: ((sent: Sent, request: Request) => Promise<Met>) | null = null
  /** An option added to what the firewall offers (`NewRecord.offers`). */
  offer: { request: string; at: string } | null = null
  /** What state the firewall is in. */
  readonly firewall = new FirewallModel()
  /** The first apply under the fault was sent. */
  #applied = false
  #inflight = 0
  #lastActivity = Date.now()
  #byUrl = new Map<string, Exchange[]>()
  #byPath = new Map<string, Exchange[]>()
  #served = new Map<string, number>()

  /**
   * The first recording that knows a request answers it, alone: the answers of
   * another route's visit do not follow its own.
   */
  constructor(recordings: Recording[]) {
    for (const { exchanges } of recordings) {
      const byUrl = new Map<string, Exchange[]>()
      const byPath = new Map<string, Exchange[]>()
      for (const exchange of exchanges) {
        const { method, url } = exchange
        push(byUrl, `${method} ${url}`, exchange)
        push(byPath, targetKey({ method, path: pathOf(url) }), exchange)
      }
      for (const [key, answers] of byUrl) if (!this.#byUrl.has(key)) this.#byUrl.set(key, answers)
      for (const [key, answers] of byPath)
        if (!this.#byPath.has(key)) this.#byPath.set(key, answers)
    }
  }

  /** Not what Vite serves from a directory named `api`. */
  async attach(page: Page) {
    await page.route(
      (url) => url.pathname.startsWith('/api/'),
      (route) => this.#handle(route)
    )
  }

  /** Something else the page waits for has happened: a part of the app was fetched. */
  touch() {
    this.#lastActivity = Date.now()
  }

  /** No request is under way, and none ended in the last `quiet` ms. */
  idle(quiet: number) {
    return this.#inflight === 0 && Date.now() - this.#lastActivity >= quiet
  }

  /** How often `target` was sent, from the log's entry `since` on. */
  count(target: Target, since = 0) {
    const key = targetKey(target)
    return this.log.slice(since).filter((sent) => targetKey(sent) === key).length
  }

  /** The writes sent, from the log's entry `since` on. */
  writes(since = 0) {
    return this.log.slice(since).filter(({ write }) => write)
  }

  async #handle(route: Route) {
    const request = route.request()
    const url = new URL(request.url())
    const sent: Sent = {
      method: request.method(),
      path: url.pathname,
      url: url.pathname + url.search,
      at: Date.now(),
      fault: null,
      write: !isRead(request.method(), url.pathname),
    }
    this.log.push(sent)
    this.#inflight++
    try {
      const met = await this.#meeting(sent, request)
      if (met && 'body' in met) return await route.fulfill(json(200, met.body))
      const kind = met?.fault ?? this.#faultFor(sent)
      sent.fault = kind
      if (sent.write && this.writeDelay) await wait(this.writeDelay)
      if (kind === 'outage' && this.fault?.hold && sent.path === PROBE) {
        // Not under way as far as `idle` goes: it lasts as long as the outage.
        this.#inflight--
        while (this.fault?.hold) await wait(20)
        this.#inflight++
        sent.fault = null
        return await route.fulfill(json(200, '{}'))
      }
      switch (kind) {
        case 'outage':
          if (typeof this.fault?.by === 'number')
            return await route.fulfill({
              status: this.fault.by,
              contentType: 'text/html',
              body: '<h1>fuzz</h1>',
            })
          return await route.abort('connectionrefused')
        case 'noAnswer':
          return await route.abort('connectionrefused')
        case 'http500':
          return await route.fulfill(json(500, '{}'))
        case 'denied':
          return await route.fulfill(json(403, '{}'))
        case 'payload':
          return await route.fulfill(json(200, '"fuzz"'))
        case 'refused':
          return await route.fulfill(json(500, JSON.stringify({ errorMessage: FIREWALL_SAYS })))
        case 'inUse':
          return await route.fulfill(json(500, JSON.stringify({ errorMessage: USED_BY })))
        case 'rejected':
          return await route.fulfill(json(200, refusal(sent.path)))
        case 'invalid': {
          if (sent.path === FIRMWARE_SET) {
            const refusal = { status: 'failure', status_msg: [FIREWALL_SAYS] }
            return await route.fulfill(json(200, JSON.stringify(refusal)))
          }
          const field = fieldWith(request.postData(), this.fault?.marker)
          const validations = { [field]: FIREWALL_SAYS }
          return await route.fulfill(
            json(200, JSON.stringify({ result: 'failed', status: 'failed', validations }))
          )
        }
      }
      if (sent.write) {
        this.firewall.wrote(sent.path)
        return await route.fulfill(json(200, accepted(sent.path)))
      }
      const answer = this.#answer(sent, request.postData())
      const state = this.firewall.answer(sent.path, answer)
      if (!answer && state) return await route.fulfill(json(state.status ?? 200, state.body))
      if (!answer) {
        this.unrecorded.add(targetKey(sent))
        return await route.fulfill(json(501, '{}'))
      }
      await route.fulfill({
        status: answer.status,
        contentType: answer.contentType,
        body: this.#bodyOf(answer, sent, request.postData()),
        ...state,
      })
    } catch {
      // The page went away with the request under way.
    } finally {
      this.#inflight--
      this.#lastActivity = Date.now()
    }
  }

  async #meeting(sent: Sent, request: Request): Promise<Met> {
    if (!this.meet) return undefined
    this.#inflight--
    try {
      return await this.meet(sent, request)
    } finally {
      this.#inflight++
    }
  }

  #faultFor(sent: Sent): FaultKind | null {
    if (this.firewall.phase === 'down') return 'outage'
    const { fault } = this
    if (!fault) return null
    if (fault.target === 'applies') {
      if (isApply(sent)) this.#applied = true
      return isApply(sent) || (fault.kind === 'outage' && this.#applied) ? fault.kind : null
    }
    if (fault.kind === 'outage') return 'outage'
    if (fault.target === 'writes') return sent.write ? fault.kind : null
    return fault.target && targetKey(fault.target) === targetKey(sent) ? fault.kind : null
  }

  /** The recorded body, as far as it still holds for what is asked now. */
  #bodyOf(answer: Exchange, { path }: Sent, postData: string | null): string {
    if (this.offer && path.endsWith(`/${this.offer.request}`))
      return withOption(answer.body, this.offer.at)
    return isCheck(path) ? stillWrong(answer, postData) : answer.body
  }

  /** The recorded answers in their order; the last one repeats, as for a poll. */
  #answer({ method, url, path }: Sent, postData: string | null): Exchange | undefined {
    const exact = this.#byUrl.get(`${method} ${url}`)
    const sameBody = postData === null ? undefined : exact?.find((e) => e.postData === postData)
    if (sameBody) return sameBody
    const key = exact ? `${method} ${url}` : targetKey({ method, path })
    const answers = exact ?? this.#byPath.get(key)
    if (!answers) return undefined
    const index = this.#served.get(key) ?? 0
    this.#served.set(key, index + 1)
    const last = answers.length - 1
    const answer = answers[Math.min(index, last)]!
    return path === COUNTERS && index > last ? later(answer, index - last) : answer
  }
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

/** The firmware settings' own controller answers with a status, not a model's result. */
const FIRMWARE_SET = '/api/core/firmware/set'

/** Shutting down and restarting. */
const POWER = /^\/api\/core\/system\/(halt|reboot)$/
const RESTORE = '/api/tensense/backup/restore'

/** Snapshots answer with a status as well, and with validations when they refuse. */
const SNAPSHOT = /^\/api\/core\/snapshots\/(add|set)(\/|$)/

/** Answers with the vouchers it made, their passwords included. */
const VOUCHERS = /\/voucher\/generate_vouchers\//
const VOUCHER = {
  username: 'fuzz',
  password: 'fuzz',
  vouchergroup: 'fuzz',
  validity: 14400,
  expirytime: 0,
}

/** The last loads Unbound's blocklists, which are applied by themselves. */
const APPLY = /\/(reconfigure|apply|reload)[\w-]*(\/|$)|^\/api\/unbound\/service\/dnsbl$/
/** A write that applies what is saved. */
export const isApply = ({ write, path }: Pick<Sent, 'write' | 'path'>) => write && APPLY.test(path)

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const ROUTE_REMOVAL = '/api/diagnostics/interface/del_route'
/** Answers with what `pfctl` printed. */
const STATE_REMOVAL = /\/firewall\/del_state\//

/** The answer that says that nothing was done, and not why. */
function refusal(path: string): string {
  if (/\/toggle_ruleset\//.test(path)) return '{"status":"error"}'
  if (path === ROUTE_REMOVAL) return '{"message":"not_found"}'
  if (STATE_REMOVAL.test(path)) return '{"result":"killed 0 states"}'
  return '{"result":"failed","status":"failed"}'
}

/** Removing a backup answers with a status alone (BackupController.php). */
const BACKUP_REMOVAL = /\/backup\/delete_backup\//

/** The answer to a write that works, as the firewall words it for this kind of path. */
function accepted(path: string): string {
  if (COMMAND.test(path)) return '{"response":"OK","result":"ok"}'
  // An entry of a table that is no part of the configuration: a route, an alias' address.
  if (path === ROUTE_REMOVAL) return '{"message":"found"}'
  if (STATE_REMOVAL.test(path)) return '{"result":"killed 1 states"}'
  if (BACKUP_REMOVAL.test(path)) return '{"status":"deleted"}'
  if (/\/alias_util\/delete\//.test(path)) return '{"status":"done"}'
  if (/\/del[\w-]*(\/|$)/.test(path)) return '{"result":"deleted"}'
  const toggled = /\/(toggle\w*|toggle)\/(?:.*\/)?([01])$/.exec(path)
  // A ruleset's answer is its new state, logging and IPsec's is that it went well.
  if (toggled?.[1] === 'toggle_ruleset') return JSON.stringify({ status: toggled[2] })
  if (toggled) {
    const result = toggled[2] === '1' ? 'Enabled' : 'Disabled'
    return JSON.stringify({ status: 'ok', result, changed: true })
  }
  if (path === RESTORE)
    return '{"result":"saved","finished":"1","interface_mismatch":"0","rebooting":"1"}'
  if (POWER.test(path) || jobOf(path) || path === FIRMWARE_SET || SNAPSHOT.test(path))
    return '{"status":"ok"}'
  if (VOUCHERS.test(path)) return JSON.stringify([VOUCHER])
  if (APPLY.test(path)) return '{"status":"ok"}'
  return '{"result":"saved"}'
}

/**
 * The model path (`route.descr`) of the posted value that holds `marker`: how
 * the firewall names a field in its validations.
 */
function fieldWith(postData: string | null, marker?: string): string {
  const find = (value: unknown, path: string[]): string[] | null => {
    if (typeof value === 'string') return marker && value.includes(marker) ? path : null
    if (value === null || typeof value !== 'object') return null
    for (const [key, item] of Object.entries(value)) {
      const found = find(item, [...path, key])
      if (found) return found
    }
    return null
  }
  return find(JSON.parse(postData ?? '{}'), [])?.join('.') ?? 'fuzz.unknown'
}

/** Counters since the interfaces came up, with the time they were read at. */
const COUNTERS = '/api/diagnostics/traffic/interface'

/** The last counters once more, `polls` polls later: a rate needs time between two of them. */
function later(answer: Exchange, polls: number): Exchange {
  const counters = JSON.parse(answer.body) as { time: number }
  return {
    ...answer,
    body: JSON.stringify({ ...counters, time: counters.time + 2 * polls }),
  }
}

const isCheck = (path: string) => /\/validate(_modem)?(\/|$)/.test(path)

/** The value at a model path, `host.server`. */
const at = (value: unknown, path: string): unknown =>
  path
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], value)

/**
 * The answer to a live check, without the messages on fields that hold
 * something else than when it was recorded. A required field that is still
 * empty keeps its message, and so holds Save.
 */
function stillWrong({ body, postData: judged }: Exchange, postData: string | null): string {
  const answer = JSON.parse(body) as { validations?: Record<string, unknown> }
  if (!answer.validations || !judged || !postData || judged === postData) return body
  const [then, now] = [JSON.parse(judged), JSON.parse(postData)] as unknown[]
  const left = Object.entries(answer.validations).filter(
    // A field the form does not have stays: only the firewall knows what it is about.
    ([field]) => JSON.stringify(at(then, field)) === JSON.stringify(at(now, field))
  )
  return JSON.stringify(
    left.length ? { ...answer, validations: Object.fromEntries(left) } : { result: 'ok' }
  )
}

/** `body` with one option more in the list at `path`; an empty list is `[]` in PHP's JSON. */
function withOption(body: string, path: string): string {
  const answer = JSON.parse(body) as Record<string, unknown>
  const keys = path.split('.')
  const last = keys.pop()!
  const node = at(answer, keys.join('.')) as Record<string, unknown>
  node[last] = { ...(node[last] as object), fuzz: { value: 'fuzz', selected: 0 } }
  return JSON.stringify(answer)
}
