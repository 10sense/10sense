import { expect, test, type Request } from '@playwright/test'
// The fixtures tool's redaction: secrets and what identifies the lab become placeholders.
import { Redactor } from '../../../tools/fixtures/redact.mjs'
import { saveRecording, type Exchange } from './recording'
import { ROUTES, SHELL_ROUTE } from './routes'

/** How long a route is watched (ms): long enough for a few rounds of a poll. */
const WATCH = 8000

function redact(redactor: Redactor, exchange: Exchange): Exchange {
  if (!exchange.contentType.startsWith('application/json')) return exchange
  try {
    const body: unknown = JSON.parse(exchange.body)
    return { ...exchange, body: JSON.stringify(redactor.redact(body, exchange.url)) }
  } catch {
    return exchange
  }
}

for (const route of [SHELL_ROUTE, ...ROUTES.map((r) => r.path)]) {
  test(`record ${route}`, async ({ page }) => {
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
    const key = (request: Request) => `${request.method()} ${new URL(request.url()).pathname}`
    page.on('request', (request) => asked.add(key(request)))
    page.on('requestfinished', (request) => answered.add(key(request)))
    await page.goto(route)
    await page.waitForTimeout(WATCH)
    await expect
      .poll(() => [...asked].filter((request) => !answered.has(request)), { timeout: 60_000 })
      .toEqual([])
    const exchanges = (await Promise.all(pending)).filter((e) => e !== null)

    // Twice: the first pass learns what is secret, wherever it appears.
    const redactor = new Redactor()
    exchanges.forEach((e) => redact(redactor, e))
    saveRecording({
      route,
      recordedAt: new Date().toISOString(),
      exchanges: exchanges.map((e) => redact(redactor, e)),
    })
  })
}
