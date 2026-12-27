import type { Page, Route } from '@playwright/test'
import { pathOf, targetKey, type Exchange, type Recording, type Target } from './recording'

/**
 * How a request fails:
 * - `http500`, `denied` (403): the firewall answers with an error;
 * - `payload`: it answers 200 with a body no schema accepts;
 * - `noAnswer`: the request gets no answer while the firewall is up (the probe
 *   answers), so it is the request's own failure;
 * - `outage`: nothing gets an answer.
 */
export type FaultKind = 'http500' | 'denied' | 'payload' | 'noAnswer' | 'outage'

export interface Fault {
  kind: FaultKind
  /** The request that fails; an outage fails every one. */
  target?: Target
}

/** A request the app sent, and the fault it met. */
export interface Sent extends Target {
  url: string
  at: number
  fault: FaultKind | null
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

  async #handle(route: Route) {
    const request = route.request()
    const url = new URL(request.url())
    const sent: Sent = {
      method: request.method(),
      path: url.pathname,
      url: url.pathname + url.search,
      at: Date.now(),
      fault: null,
    }
    this.log.push(sent)
    this.#inflight++
    try {
      const kind = this.#faultFor(sent)
      sent.fault = kind
      switch (kind) {
        case 'outage':
        case 'noAnswer':
          return await route.abort('connectionrefused')
        case 'http500':
          return await route.fulfill(json(500, '{}'))
        case 'denied':
          return await route.fulfill(json(403, '{}'))
        case 'payload':
          return await route.fulfill(json(200, '"fuzz"'))
      }
      const answer = this.#answer(sent, request.postData())
      if (!answer) {
        this.unrecorded.add(targetKey(sent))
        return await route.fulfill(json(501, '{}'))
      }
      await route.fulfill({
        status: answer.status,
        contentType: answer.contentType,
        body: answer.body,
      })
    } catch {
      // The page went away with the request under way.
    } finally {
      this.#inflight--
      this.#lastActivity = Date.now()
    }
  }

  #faultFor(sent: Sent): FaultKind | null {
    const { fault } = this
    if (!fault) return null
    if (fault.kind === 'outage') return 'outage'
    return fault.target && targetKey(fault.target) === targetKey(sent) ? fault.kind : null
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
    return answers[Math.min(index, answers.length - 1)]
  }
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}
