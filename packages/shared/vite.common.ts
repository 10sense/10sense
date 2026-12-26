import { hostname as osHostname } from 'node:os'
import { Agent } from 'node:https'
import { getCACertificates } from 'node:tls'
import { fileURLToPath, URL } from 'node:url'
import { loadEnv, type ProxyOptions } from 'vite'
import { isSameOriginRequest } from './devProxyOrigin'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))

export const hostname = osHostname()
/** The name the OS advertises over mDNS (Vite does not): the short host name plus `.local`. */
export const mdnsName = `${hostname.split('.')[0]}.local`

/**
 * Dev server options: listen on all interfaces and accept this machine's names.
 * Vite checks `allowedHosts` only over plain HTTP. Over HTTPS the certificate stops
 * DNS rebinding, because it is not valid for another site's name.
 */
export const devServerOptions = {
  host: true,
  allowedHosts: ['localhost', '127.0.0.1', hostname, mdnsName],
}

/**
 * Dev-only proxy to a real firewall, so the app and the firewall share an origin.
 *
 * Requests that another website made the browser send are refused (CSRF). With
 * `useApiKey`, the API key from .env is added in the Node process and is the only
 * credential: cookies are stripped both ways. Anyone who can reach the dev server
 * can use the key, and the server listens on all interfaces: only run it on a network you trust.
 */
export function opnsenseProxy(
  mode: string,
  paths: string[],
  { useApiKey = false } = {}
): Record<string, ProxyOptions> | undefined {
  const env = loadEnv(mode, repoRoot, 'OPNSENSE_')
  const target = env.OPNSENSE_URL
  if (!target) return undefined

  const key = useApiKey ? env.OPNSENSE_API_KEY : undefined
  const secret = useApiKey ? env.OPNSENSE_API_SECRET : undefined
  if (useApiKey && !(key && secret)) {
    throw new Error('OPNSENSE_API_KEY and OPNSENSE_API_SECRET are required in .env')
  }

  const verify = env.OPNSENSE_TLS_VERIFY !== 'false'

  const options: ProxyOptions = {
    target,
    changeOrigin: true,
    // Node trusts only its bundled CAs. Also trust the OS store, so a firewall
    // certificate from a private CA installed on this machine verifies.
    agent: target.startsWith('https:')
      ? new Agent({
          ca: [...getCACertificates('default'), ...getCACertificates('system')],
          rejectUnauthorized: verify,
        })
      : undefined,
    auth: useApiKey ? `${key}:${secret}` : undefined,
    configure: (proxy) => {
      // No answer from the firewall is a 502, as from a real gateway, which the
      // app takes for an outage (apiOutage). Vite's own handler, which runs
      // after this one, would answer 500, as if the firewall had failed.
      proxy.on('error', (_error, _req, res) => {
        if ('writeHead' in res && !res.headersSent && !res.writableEnded) res.writeHead(502).end()
      })
      if (!useApiKey) return
      // The firewall sets a session cookie even for key requests. Passing it on
      // would overwrite the browser's own login session.
      proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('cookie'))
      proxy.on('proxyRes', (proxyRes) => delete proxyRes.headers['set-cookie'])
    },
    secure: verify,
    // Returning false answers 404 instead of proxying.
    bypass: (req) => (isSameOriginRequest(req.headers) ? undefined : false),
  }
  return Object.fromEntries(paths.map((path) => [path, options]))
}

/** Where `pnpm dev:backend` runs the multi-admin backend (apps/multiadmin). */
const MULTIADMIN_URL = 'http://127.0.0.1:3001'

/**
 * Dev-only proxy to the multi-admin backend, which holds the firewall keys and
 * forwards `/api` to the selected firewall. As with `opnsenseProxy`, requests
 * that another website made the browser send are refused.
 */
export function multiadminProxy(): Record<string, ProxyOptions> {
  const options: ProxyOptions = {
    target: MULTIADMIN_URL,
    // The backend only accepts its own Host header.
    changeOrigin: true,
    bypass: (req) => (isSameOriginRequest(req.headers) ? undefined : false),
  }
  return { '/api': options, '/multiadmin-api': options }
}
