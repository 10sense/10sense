import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchSession, submitLogin } from '../opnsenseSession'

const loginPage = `<html><body class="page-login"><form method="post">
  <input type="hidden" name="k3y" value="t0ken" />
  <input id="usernamefld" name="usernamefld" /></form></body></html>`

function respond(body: string, { status = 200, redirected = false, path = '/index.php' } = {}) {
  const fetchMock = vi.fn().mockResolvedValue({
    status,
    redirected,
    url: `http://localhost${path}`,
    text: async () => body,
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('opnsenseSession', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reads the CSRF token from the login form', async () => {
    respond(loginPage)
    expect(await fetchSession()).toEqual({
      kind: 'signedOut',
      csrf: { name: 'k3y', value: 't0ken' },
    })
  })

  it('posts the fields the legacy form expects', async () => {
    const fetchMock = respond(loginPage)
    await submitLogin({ name: 'k3y', value: 't0ken' }, 'admin', 'p&ss word')

    const body = fetchMock.mock.calls[0]?.[1]?.body as URLSearchParams
    expect(Object.fromEntries(body)).toEqual({
      k3y: 't0ken',
      usernamefld: 'admin',
      passwordfld: 'p&ss word',
      login: '1',
    })
  })

  it.each(['/ui/user_portal', '/system_usermanager_passwordmg.php'])(
    'treats a redirect as logged in and notices a forced password change (%s)',
    async (path) => {
      respond('<html></html>', { redirected: true, path })
      expect(await fetchSession()).toEqual({ kind: 'signedIn', passwordChangeRequired: true })
    }
  )

  it.each([
    ['<html><body class="page-login">DNS Rebind attack</body></html>', 200, 'rejected'],
    ['<html></html>', 403, 'csrfFailed'],
    ['<html></html>', 502, 'unavailable'],
    ['<html><body>some other server</body></html>', 200, 'unavailable'],
  ])('classifies %s (%i) as %s', async (body, status, kind) => {
    respond(body, { status })
    expect((await fetchSession()).kind).toBe(kind)
  })
})
