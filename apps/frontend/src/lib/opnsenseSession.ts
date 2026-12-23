/*
 * OPNsense has no API for logging in, so this drives the legacy PHP form at
 * /index.php. It is the only code that knows about that HTML. It does not tell
 * who is signed in: the plugin's session endpoint does (store/sessionStore).
 */

const ENDPOINT = '/index.php'
/** As the API client's (lib/api). */
const TIMEOUT = 15_000

export interface CsrfToken {
  name: string
  value: string
}

export type LoginPage =
  | { kind: 'form'; csrf: CsrfToken }
  /** A redirect, or the setup wizard in place: there is a session, or there was one. */
  | { kind: 'passed' }
  /** The firewall's error page, e.g. a failed DNS rebinding or referrer check. */
  | { kind: 'rejected'; detail: string }
  | { kind: 'csrfFailed' }
  | { kind: 'unavailable' }

/** Redirects are not followed: what core serves behind them is of no interest. */
const request = (url: string, init?: RequestInit) =>
  fetch(url, {
    ...init,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT),
  })

async function readPage(response: Response): Promise<LoginPage> {
  if (response.type === 'opaqueredirect') return { kind: 'passed' }
  if (response.status === 403) return { kind: 'csrfFailed' }

  const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
  const form = doc.querySelector('#usernamefld')?.closest('form')
  if (form) {
    const token = form.querySelector<HTMLInputElement>('input[type="hidden"]')
    if (!token?.name) return { kind: 'unavailable' }
    return { kind: 'form', csrf: { name: token.name, value: token.value } }
  }
  if (doc.body.classList.contains('page-login')) {
    return { kind: 'rejected', detail: doc.body.textContent?.replace(/\s+/g, ' ').trim() ?? '' }
  }
  if (doc.querySelector('link[href*="/ui/themes/"]')) return { kind: 'passed' }
  return { kind: 'unavailable' }
}

const getPage = async () => readPage(await request(ENDPOINT))

/** The login form, for its token. */
export async function openLogin(): Promise<LoginPage> {
  const page = await getPage()
  // An expired session is destroyed by the first request, which core redirects.
  return page.kind === 'passed' ? getPage() : page
}

export async function submitLogin(
  csrf: CsrfToken,
  username: string,
  password: string
): Promise<LoginPage> {
  const body = new URLSearchParams({
    [csrf.name]: csrf.value,
    usernamefld: username,
    passwordfld: password,
    login: '1',
  })
  return readPage(await request(ENDPOINT, { method: 'POST', body }))
}

export async function endSession(): Promise<void> {
  // Upstream logs out on a plain GET (itself open to CSRF) and redirects to '/'.
  const response = await request(`${ENDPOINT}?logout`)
  if (response.type !== 'opaqueredirect' && !response.ok) {
    throw new Error(`Logout answered ${response.status}`)
  }
}
