import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'
import { assertAllowed } from './operations.mjs'

const DEFAULT_TIMEOUT = 60_000

/**
 * The only code that talks to the firewall. Every request passes the allow-list first, and
 * node:http never follows a redirect, so a request cannot end up anywhere else.
 */
export function createClient({ url, key, secret, verify }) {
  const { protocol, hostname, port } = new URL(url)
  const secure = protocol === 'https:'
  if (!secure && protocol !== 'http:') throw new Error('OPNSENSE_URL must be http or https')

  // As in packages/shared/vite.common.ts: also trust the CAs installed on this machine.
  const agent = secure
    ? new https.Agent({
        ca: [...tls.getCACertificates('default'), ...tls.getCACertificates('system')],
        rejectUnauthorized: verify,
      })
    : undefined

  /**
   * Resolves to `{ status, headers, text }`, or `{ status: null, error }` when there was no
   * complete answer. `error` is a code, never a message: messages name the host.
   */
  async function request(
    method,
    path,
    { body, timeout = DEFAULT_TIMEOUT, headersOnly = false } = {}
  ) {
    assertAllowed(method, path)
    const payload = body === undefined ? undefined : JSON.stringify(body)

    return new Promise((resolve) => {
      const signal = AbortSignal.timeout(timeout)
      const fail = (error) =>
        resolve({
          status: null,
          error: signal.aborted ? 'timeout' : `request failed (${error?.code ?? 'unknown'})`,
        })
      const req = (secure ? https : http).request(
        {
          protocol,
          // URL keeps the brackets of an IPv6 address; http.request does not want them.
          hostname: hostname.replace(/^\[|\]$/g, ''),
          port,
          path: `/api/${path}`,
          method,
          agent,
          auth: `${key}:${secret}`,
          signal,
          headers: {
            accept: 'application/json',
            ...(payload !== undefined && {
              'content-type': 'application/json',
              'content-length': Buffer.byteLength(payload),
            }),
          },
        },
        (res) => {
          const answer = { status: res.statusCode, headers: res.headers }
          if (headersOnly) {
            resolve(answer)
            res.destroy()
            return
          }
          const chunks = []
          res.on('data', (chunk) => chunks.push(chunk))
          res.on('error', fail)
          res.on('end', () => resolve({ ...answer, text: Buffer.concat(chunks).toString('utf8') }))
        }
      )
      req.on('error', fail)
      req.end(payload)
    })
  }

  return { request }
}
