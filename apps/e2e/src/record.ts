import { expect, test, type Request } from '@playwright/test'
// The fixtures tool's redaction: secrets and what identifies the lab become placeholders.
import { Redactor } from '../../../tools/fixtures/redact.mjs'
import { readOnly } from './firewall'
import { hasRecording, pathOf, saveRecording, type Exchange } from './recording'
import { RECORD_ROUTES, ROUTES, SHELL_ROUTE } from './routes'

/** How long a route is watched (ms): long enough for a few rounds of a poll. */
const WATCH = 8000

/** JSON text redacted, or as it is when it is no JSON. `path` is the operation's, as the redactor knows it. */
function redactJson(redactor: Redactor, text: string, path: string): string {
  try {
    return JSON.stringify(redactor.redact(JSON.parse(text) as unknown, path))
  } catch {
    return text
  }
}

/** The answer and what was posted. The query stays: the replay finds an answer by it. */
function redact(redactor: Redactor, exchange: Exchange): Exchange {
  const path = pathOf(exchange.url).replace(/^\/api\//, '')
  const { body, postData, contentType } = exchange
  return {
    ...exchange,
    postData: postData === null ? null : redactJson(redactor, postData, path),
    body: contentType.startsWith('application/json') ? redactJson(redactor, body, path) : body,
  }
}

for (const route of [SHELL_ROUTE, ...ROUTES, ...RECORD_ROUTES]) {
  test(`record ${route}`, async ({ page }) => {
    // To go on after a run that was cut short.
    test.skip(!!process.env.E2E_RECORD_MISSING && hasRecording(route), 'already recorded')
    const pending: Promise<Exchange | null>[] = []
    page.on('response', (response) => {
      const request = response.request()
      const url = new URL(request.url())
      if (!url.pathname.startsWith('/api/')) return
      pending.push(
        response.text().then(
          (body) => ({
            method: request.method(),
            url: url.pathname + url.search,
            postData: request.postData(),
            status: response.status(),
            contentType: response.headers()['content-type'] ?? '',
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
