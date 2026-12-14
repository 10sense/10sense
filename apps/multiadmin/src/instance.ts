import { parseHTML } from 'linkedom'
import { Agent, request } from 'undici'
import type { InstanceStatus } from '@shared/zod/multiadmin/instance.dto'
import { AppError } from './errors'

/*
 * Everything this backend knows about talking to a firewall. There is no login
 * API, so issuing a key drives the PHP form at /index.php, as the frontend's
 * lib/opnsenseSession.ts does in a browser.
 */

/** Firewalls usually have self-signed certificates; the PoC doesn't verify. */
export const dispatcher = new Agent({ connect: { rejectUnauthorized: false } })

const PROBE_TIMEOUT = 5_000
const LOGIN_TIMEOUT = 15_000

export function basicAuth(key: string, secret: string): string {
  return `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`
}

/** Whether the firewall is up and still accepts the key. */
export async function probe(
  url: string,
  key: string,
  secret: string
): Promise<InstanceStatus['status']> {
  return (await checkAccess(url, key, secret)).status
}

/**
 * Like `probe`, also naming the other address `url` redirects to, if it does
 * (typically http:// to https://), so the user can be told which one to enter.
 */
export async function checkAccess(
  url: string,
  key: string,
  secret: string
): Promise<{ status: InstanceStatus['status']; redirectsTo?: string }> {
  try {
    const response = await request(`${url}/api/diagnostics/system/system_information`, {
      dispatcher,
      headers: { authorization: basicAuth(key, secret) },
      signal: AbortSignal.timeout(PROBE_TIMEOUT),
    })
    await response.body.dump()
    const status = response.statusCode
    // 403: the key works, but its user may not read system information.
    if ((status >= 200 && status < 300) || status === 403) return { status: 'online' }
    if (status === 401) return { status: 'key_rejected' }
    const { location } = response.headers
    if (isRedirect(status) && typeof location === 'string') {
      const target = new URL(location, url).origin
      if (target !== url) return { status: 'offline', redirectsTo: target }
    }
    return { status: 'offline' }
  } catch {
    return { status: 'offline' }
  }
}

/** A browser-like session: keeps cookies and never follows redirects. */
function openSession(origin: string) {
  const cookies = new Map<string, string>()

  return async function send(
    path: string,
    options: { method?: 'GET' | 'POST'; headers?: Record<string, string>; body?: string } = {}
  ) {
    const cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    try {
      const response = await request(`${origin}${path}`, {
        dispatcher,
        method: options.method ?? 'GET',
        headers: { ...options.headers, ...(cookie ? { cookie } : {}) },
        body: options.body,
        signal: AbortSignal.timeout(LOGIN_TIMEOUT),
      })
      // In order, so the newest value wins: the session id changes at login.
      for (const header of [response.headers['set-cookie'] ?? []].flat()) {
        const pair = header.split(';')[0] ?? ''
        const split = pair.indexOf('=')
        if (split > 0) cookies.set(pair.slice(0, split).trim(), pair.slice(split + 1))
      }
      const location = response.headers.location
      return {
        status: response.statusCode,
        location: typeof location === 'string' ? new URL(location, origin) : null,
        text: await response.body.text(),
      }
    } catch {
      throw new AppError(502, 'firewall_unreachable')
    }
  }
}

function readPage(html: string) {
  const { document } = parseHTML(html)
  const form = document.querySelector('#usernamefld')?.closest('form')
  const token = form?.querySelector('input[type="hidden"]')
  const name = token?.getAttribute('name')
  const value = token?.getAttribute('value')
  const body = document.querySelector('body')
  return {
    hasForm: Boolean(form),
    csrf: name && value ? { name, value } : null,
    isLoginPage: body?.classList.contains('page-login') ?? false,
    text: body?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 500) ?? '',
  }
}

const isRedirect = (status: number) => status >= 300 && status < 400

/** Log in as the user, run `use` in that session, and sign out again. */
async function withLogin<T>(
  url: string,
  username: string,
  password: string,
  use: (send: ReturnType<typeof openSession>, csrf: string) => Promise<T>
): Promise<T> {
  const send = openSession(url)

  const first = await send('/index.php')
  if (isRedirect(first.status)) {
    const target = first.location?.origin
    throw new AppError(422, 'url_redirects', target ? { detail: target } : {})
  }
  const page = readPage(first.text)
  if (!page.hasForm && page.isLoginPage) {
    throw new AppError(422, 'login_rejected', { detail: page.text })
  }
  const csrf = page.csrf
  if (!csrf) throw new AppError(422, 'not_opnsense')

  try {
    const login = await send('/index.php', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        [csrf.name]: csrf.value,
        usernamefld: username,
        passwordfld: password,
        login: '1',
      }).toString(),
    })
    if (login.status === 403) throw new AppError(422, 'csrf_failed')
    if (login.location?.pathname === '/ui/user_portal') {
      throw new AppError(422, 'password_change_required')
    }
    if (!isRedirect(login.status)) {
      const answer = readPage(login.text)
      if (answer.hasForm) throw new AppError(422, 'invalid_credentials')
      if (answer.isLoginPage) {
        throw new AppError(422, 'login_rejected', { detail: answer.text })
      }
      throw new AppError(422, 'not_opnsense')
    }

    return await use(send, csrf.value)
  } finally {
    await send('/index.php?logout').catch(() => {})
  }
}

/** Throw unless the firewall accepts this username and password. */
export async function checkLogin(url: string, username: string, password: string): Promise<void> {
  await withLogin(url, username, password, async () => {})
}

/** Log in as the user, create an API key for them, and sign out again. */
export async function issueKey(
  url: string,
  username: string,
  password: string
): Promise<{ key: string; secret: string }> {
  return withLogin(url, username, password, async (send, csrf) => {
    const added = await send(`/api/auth/user/add_api_key/${pathSegment(username)}`, {
      method: 'POST',
      headers: { 'x-csrftoken': csrf },
    })
    // A session without the privilege is redirected rather than refused.
    if (isRedirect(added.status) || added.status === 401 || added.status === 403) {
      throw new AppError(422, 'key_denied')
    }
    return readKey(added.text)
  })
}

/**
 * Encode only what a path segment can't hold. OPNsense compares the segment
 * without decoding it, so `user@example.com` has to arrive as typed.
 */
function pathSegment(value: string): string {
  // Undo encodeURIComponent for the other characters a segment allows: $&+,:;=@
  return encodeURIComponent(value).replace(/%(24|26|2B|2C|3A|3B|3D|40)/g, (encoded) =>
    decodeURIComponent(encoded)
  )
}

function readKey(text: string): { key: string; secret: string } {
  try {
    const { result, key, secret } = JSON.parse(text) as Record<string, unknown>
    if (result === 'ok' && typeof key === 'string' && typeof secret === 'string') {
      return { key, secret }
    }
  } catch {
    // Not JSON; reported below. The text may hold a secret, so it is not kept.
  }
  throw new AppError(422, 'key_issue_failed')
}
