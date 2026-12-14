/**
 * A static file of the firewall's web server, which answers without a session
 * and runs no PHP. The dev server proxies `/ui`, so it reaches the firewall too.
 */
const PROBE = '/ui/themes/opnsense/build/images/favicon.png'

/** Whether the firewall answers a HEAD request. */
export async function isFirewallReachable(): Promise<boolean> {
  try {
    const response = await fetch(PROBE, {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    return response.ok
  } catch {
    return false
  }
}
