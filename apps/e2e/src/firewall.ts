import type { Page } from '@playwright/test'

/**
 * POSTs that only read, by the last parts of their path: searches, queries
 * and lists, a form's live checks, and the ones `READS` in the frontend's
 * lib/api.ts names.
 */
const READ_POST = [
  /\/(search|query|list)[\w-]*(\/[^/]*)?$/,
  /^\/api\/tensense\/[\w/]+\/validate(_modem)?(\/[^/]+)*$/,
  // A log's module and scope, and no more: `clear` after them empties it.
  /^\/api\/diagnostics\/log\/[^/]+\/[^/]+$/,
  /^\/api\/core\/firmware\/(changelog|details|license)\//,
  /^\/api\/firewall\/alias_util\/list\//,
  /^\/api\/unbound\/diagnostics\/test_blocklist$/,
  // Tables that upstream fills from a POST without `search` in its name.
  /^\/api\/diagnostics\/interface\/get_(pfsync_nodes|vip_status)$/,
  /^\/api\/syslog\/service\/stats$/,
]

/** Whether a request changes nothing on the firewall. */
export const isRead = (method: string, path: string) =>
  method === 'GET' || (method === 'POST' && READ_POST.some((read) => read.test(path)))

/**
 * Keeps a page that talks to a real firewall from changing it: a request that
 * is neither a GET nor a POST known to read is not sent. Returns the refused
 * requests, which a run must end without.
 */
export async function readOnly(page: Page): Promise<string[]> {
  const refused: string[] = []
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const request = route.request()
      const { pathname } = new URL(request.url())
      const method = request.method()
      if (isRead(method, pathname)) return route.continue()
      refused.push(`${method} ${pathname}`)
      return route.abort('blockedbyclient')
    }
  )
  return refused
}
