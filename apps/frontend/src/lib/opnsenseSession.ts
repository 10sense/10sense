/*
 * OPNsense has no API for logging in, so this drives
 * the legacy PHP form at /index.php and infers the outcome from the response.
 * It is the only code that knows about that HTML.
 */

const ENDPOINT = '/index.php'

/**
 * Where the firewall sends a user who must change their password. Core 26.7
 * redirects the first to the second, a legacy page.
 */
const PASSWORD_PAGES = ['/ui/user_portal', '/system_usermanager_passwordmg.php']

export type SessionPage =
  | { kind: 'signedOut'; csrf: { name: string; value: string } }
  | { kind: 'signedIn'; passwordChangeRequired: boolean }
  /** The firewall's error page, e.g. a failed DNS rebinding or referrer check. */
  | { kind: 'rejected'; detail: string }
  | { kind: 'csrfFailed' }
  | { kind: 'unavailable' }

async function readPage(response: Response): Promise<SessionPage> {
  if (response.status === 403) return { kind: 'csrfFailed' }

  const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
  const form = doc.querySelector('#usernamefld')?.closest('form')
  if (form) {
    const token = form.querySelector<HTMLInputElement>('input[type="hidden"]')
    if (!token?.name) return { kind: 'unavailable' }
    return { kind: 'signedOut', csrf: { name: token.name, value: token.value } }
  }
  if (doc.body.classList.contains('page-login')) {
    return { kind: 'rejected', detail: doc.body.textContent?.replace(/\s+/g, ' ').trim() ?? '' }
  }
  // Only a logged-in user is redirected away from index.php. The initial setup
  // wizard is the exception: it renders a themed page in place.
  if (response.redirected || doc.querySelector('link[href*="/ui/themes/"]')) {
    const path = new URL(response.url, window.location.origin).pathname
    return { kind: 'signedIn', passwordChangeRequired: PASSWORD_PAGES.includes(path) }
  }
  return { kind: 'unavailable' }
}

export async function fetchSession(): Promise<SessionPage> {
  return readPage(await fetch(ENDPOINT, { cache: 'no-store' }))
}

export async function submitLogin(
  csrf: { name: string; value: string },
  username: string,
  password: string
): Promise<SessionPage> {
  const body = new URLSearchParams({
    [csrf.name]: csrf.value,
    usernamefld: username,
    passwordfld: password,
    login: '1',
  })
  return readPage(await fetch(ENDPOINT, { method: 'POST', body }))
}

export async function endSession(): Promise<void> {
  // Upstream logs out on a plain GET (itself open to CSRF) and redirects to '/'.
  // Not following the redirect keeps this independent of what is served there.
  await fetch(`${ENDPOINT}?logout`, { redirect: 'manual', cache: 'no-store' })
}
