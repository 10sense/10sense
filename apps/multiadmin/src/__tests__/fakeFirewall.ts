import { createServer, type IncomingHttpHeaders } from 'node:http'
import type { AddressInfo } from 'node:net'

// Just enough of OPNsense's web GUI to adopt it: the login form (authgui.inc,
// csrf.inc), add_api_key, and key-authenticated API calls.

export interface RecordedRequest {
  method: string
  url: string
  headers: IncomingHttpHeaders
  cookie: string
  body: string
}

export interface FakeFirewallOptions {
  username?: string
  password?: string
  key?: string
  secret?: string
  /** What GET /index.php answers. */
  loginPage?: 'form' | 'error' | 'other' | 'redirect'
  redirectTo?: string
  /** Overrides what a login POST answers. */
  login?: 'csrf' | 'error' | 'passwordChange'
  addKey?: 'ok' | 'forbidden' | 'redirect' | 'failed'
  /** Overrides the status of key-authenticated API calls. */
  apiStatus?: number
  /** Redirects key-authenticated API calls here, as an http:// address does. */
  apiRedirect?: string
}

const CSRF_NAME = 'aBcKey'
const CSRF_VALUE = 'tOk3n'

const loginForm = `<html><head></head><body class="page-login">
  <form method="post"><input type="hidden" name="${CSRF_NAME}" value="${CSRF_VALUE}" />
  <input id="usernamefld" name="usernamefld" /><input id="passwordfld" name="passwordfld" />
  </form></body></html>`

const errorPage = `<html><body class="page-login"><div>
  <p>A potential <a href="#">DNS Rebind attack</a> has been detected.</p></div></body></html>`

export async function startFakeFirewall(options: FakeFirewallOptions = {}) {
  const {
    username = 'root',
    password = 'opnsense',
    key = 'K+/=',
    secret = 'S+/=',
    loginPage = 'form',
    redirectTo = 'https://fw01/index.php',
    login,
    addKey = 'ok',
    apiStatus,
    apiRedirect,
  } = options
  const requests: RecordedRequest[] = []

  const server = createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const url = req.url ?? '/'
      const method = req.method ?? 'GET'
      const body = Buffer.concat(chunks).toString()
      const cookie = req.headers.cookie ?? ''
      requests.push({ method, url, headers: req.headers, cookie, body })

      const html = (status: number, content: string, cookies: string[] = []) => {
        res.writeHead(status, { 'content-type': 'text/html', 'set-cookie': cookies })
        res.end(content)
      }
      const redirect = (location: string, cookies: string[] = []) => {
        res.writeHead(302, { location, 'set-cookie': cookies })
        res.end()
      }
      const json = (status: number, content: unknown) => {
        res.writeHead(status, {
          'content-type': 'application/json',
          'set-cookie': ['PHPSESSID=leaked; path=/'],
        })
        res.end(JSON.stringify(content))
      }

      if (url === '/index.php?logout') return redirect('/')

      if (url === '/index.php' && method === 'GET') {
        if (loginPage === 'redirect') return redirect(redirectTo)
        if (loginPage === 'error') return html(200, errorPage)
        if (loginPage === 'other') return html(200, '<html><body>It works!</body></html>')
        return html(200, loginForm, ['PHPSESSID=before; path=/; HttpOnly'])
      }

      if (url === '/index.php' && method === 'POST') {
        const form = new URLSearchParams(body)
        if (login === 'csrf' || form.get(CSRF_NAME) !== CSRF_VALUE) {
          return html(403, '<html><body>CSRF check failed</body></html>')
        }
        if (login === 'error') return html(200, errorPage)
        if (form.get('usernamefld') !== username || form.get('passwordfld') !== password) {
          return html(200, loginForm)
        }
        // Like OPNsense: the old id is set again before the regenerated one.
        return redirect(login === 'passwordChange' ? '/ui/user_portal' : '/index.php', [
          'PHPSESSID=before; path=/',
          'PHPSESSID=after; path=/; HttpOnly',
        ])
      }

      if (url.startsWith('/api/auth/user/add_api_key/')) {
        const signedIn =
          cookie.includes('PHPSESSID=after') && req.headers['x-csrftoken'] === CSRF_VALUE
        if (!signedIn || addKey === 'redirect') return redirect('/?url=/api')
        if (addKey === 'forbidden') return json(403, { status: 403 })
        // OPNsense compares the path segment as sent, without decoding it. The
        // slash is the exception here, so a name containing one can be tested.
        const named = url.slice('/api/auth/user/add_api_key/'.length).replaceAll('%2F', '/')
        if (addKey === 'failed' || named !== username) return json(200, { result: 'failed' })
        return json(200, { result: 'ok', hostname: 'fw01.lab', key, secret })
      }

      if (apiRedirect) return redirect(`${apiRedirect}${url}`)

      const expected = `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`
      const status = apiStatus ?? (req.headers.authorization === expected ? 200 : 401)
      return json(status, { path: url })
    })
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections()
        server.close(() => resolve())
      }),
  }
}
