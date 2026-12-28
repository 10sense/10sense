import { expect, test, type Page, type Request } from '@playwright/test'
// The fixtures tool's redaction: secrets and what identifies the lab become placeholders.
import { Redactor } from '../../../tools/fixtures/redact.mjs'
import { readOnly } from './firewall'
import { hasRecording, pathOf, saveRecording, type Exchange } from './recording'
import { RECORD_ROUTES, ROUTES, SHELL_ROUTE } from './routes'

/** How long a route is watched (ms): long enough for a few rounds of a poll. */
const WATCH = 8000

/** How long an event stream, which has no end, is read (ms). */
const LISTEN = 3000
const isStream = (contentType: string) => contentType.startsWith('text/event-stream')

/** JSON text redacted, or as it is when it is no JSON. `path` is the operation's, as the redactor knows it. */
function redactJson(redactor: Redactor, text: string, path: string): string {
  try {
    return JSON.stringify(redactor.redact(JSON.parse(text) as unknown, path))
  } catch {
    return text
  }
}

/** A stream's events, each redacted as an answer of its own. */
const redactEvents = (redactor: Redactor, text: string, path: string) =>
  text.replace(
    /^(data: ?)(.+)$/gm,
    (_, field: string, data: string) => field + redactJson(redactor, data, path)
  )

/** The first events of a stream, whole ones only: opened once more, as the page's own has no end. */
const listen = (page: Page, url: string) =>
  page.evaluate(
    async ([address, time]) => {
      const response = await fetch(address)
      const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader()
      const timer = setTimeout(() => void reader.cancel(), time)
      let text = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        text += value
      }
      clearTimeout(timer)
      return text.slice(0, text.lastIndexOf('\n\n') + 2)
    },
    [url, LISTEN] as const
  )

/** The answer and what was posted. The query stays: the replay finds an answer by it. */
function redact(redactor: Redactor, exchange: Exchange): Exchange {
  const path = pathOf(exchange.url).replace(/^\/api\//, '')
  const { body, postData, contentType } = exchange
  return {
    ...exchange,
    postData: postData === null ? null : redactJson(redactor, postData, path),
    body: contentType.startsWith('application/json')
      ? redactJson(redactor, body, path)
      : isStream(contentType)
        ? redactEvents(redactor, body, path)
        : body,
  }
}

for (const route of [SHELL_ROUTE, ...ROUTES, ...RECORD_ROUTES]) {
  test(`record ${route}`, async ({ page }) => {
    // To go on after a run that was cut short.
    test.skip(!!process.env.E2E_RECORD_MISSING && hasRecording(route), 'already recorded')
    const pending: Promise<Exchange | null>[] = []
    const streams = new Map<string, string>()
    page.on('response', (response) => {
      const request = response.request()
      const url = new URL(request.url())
      if (!url.pathname.startsWith('/api/')) return
      const contentType = response.headers()['content-type'] ?? ''
      if (isStream(contentType)) {
        answered.add(key(request))
        streams.set(url.pathname + url.search, contentType)
        return
      }
      pending.push(
        response.text().then(
          (body) => ({
            method: request.method(),
            url: url.pathname + url.search,
            postData: request.postData(),
            status: response.status(),
            contentType,
            body,
          }),
          () => null
        )
      )
    })
    // A slow answer (the traffic's top hosts take ten seconds) is waited for. Not
    // for nothing to be under way: a poll asks again at once.
    const asked = new Set<string>()
    const answered = new Set<string>()
    const isApi = (request: Request) => new URL(request.url()).pathname.startsWith('/api/')
    const key = (request: Request) => `${request.method()} ${new URL(request.url()).pathname}`
    page.on('request', (request) => isApi(request) && asked.add(key(request)))
    page.on('requestfinished', (request) => answered.add(key(request)))
    // Given up by the app, as a search that a newer one replaces: not waited for.
    page.on('requestfailed', (request) => answered.add(key(request)))
    const refused = await readOnly(page)
    await page.goto(route)
    await page.waitForTimeout(WATCH)
    await expect
      .poll(() => [...asked].filter((request) => !answered.has(request)), { timeout: 60_000 })
      .toEqual([])
    expect(refused, 'the page tried to change the firewall').toEqual([])
    const exchanges = (await Promise.all(pending)).filter((e) => e !== null)
    for (const [url, contentType] of streams) {
      const body = await listen(page, url)
      exchanges.push({ method: 'GET', url, postData: null, status: 200, contentType, body })
    }

    // Twice: the first pass learns what is secret, wherever it appears.
    const redactor = new Redactor()
    exchanges.forEach((e) => redact(redactor, e))
    saveRecording({
      route,
      recordedAt: new Date().toISOString(),
      saves: (await page.locator('button[type=submit]').count()) > 0,
      exchanges: exchanges.map((e) => redact(redactor, e)),
    })
  })
}
