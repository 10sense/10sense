/**
 * Whether a proxied request may have been made by a page of this dev server.
 *
 * Browsers send `Sec-Fetch-*` only to trustworthy origins (HTTPS or localhost), so
 * over plain HTTP at a LAN name or IP the header is missing. Then the request must
 * name its own host in `Origin` (or, without one, `Referer`). A missing, `null` or
 * unparsable value is refused.
 */
export function isSameOriginRequest(headers: {
  host?: string
  'sec-fetch-site'?: string | string[]
  origin?: string | string[]
  referer?: string | string[]
}): boolean {
  const site = headers['sec-fetch-site']
  if (site !== undefined) return site === 'same-origin' || site === 'none'

  const source = headers.origin ?? headers.referer
  if (typeof source !== 'string' || !headers.host) return false
  try {
    return new URL(source).host.toLowerCase() === headers.host.toLowerCase()
  } catch {
    return false
  }
}
