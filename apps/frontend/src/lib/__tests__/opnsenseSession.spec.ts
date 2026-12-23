import { afterEach, describe, expect, it, vi } from 'vitest'
import { endSession, openLogin, submitLogin } from '../opnsenseSession'

const loginPage = `<html><body class="page-login"><form method="post">
  <input type="hidden" name="k3y" value="t0ken" />
  <input id="usernamefld" name="usernamefld" /></form></body></html>`
const signedOut = { kind: 'form', csrf: { name: 'k3y', value: 't0ken' } }

const answer = (body = '', status = 200) => ({
  type: 'basic',
  status,
  ok: status < 300,
  text: async () => body,
})
/** What `redirect: 'manual'` gives for a redirect. */
const redirect = { type: 'opaqueredirect', status: 0, ok: false, text: async () => '' }

function respond(...responses: object[]) {
  const fetchMock = vi.fn()
  for (const response of responses) fetchMock.mockResolvedValueOnce(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('opnsenseSession', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('reads the CSRF token from the login form, with a timeout', async () => {
    const fetchMock = respond(answer(loginPage))
    expect(await openLogin()).toEqual(signedOut)
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      redirect: 'manual',
      signal: expect.any(AbortSignal),
    })
  })

  it('asks again when an expired session is redirected away', async () => {
    const fetchMock = respond(redirect, answer(loginPage))
    expect(await openLogin()).toEqual(signedOut)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('takes a second redirect for a session', async () => {
    respond(redirect, redirect)
    expect(await openLogin()).toEqual({ kind: 'passed' })
  })

  it('posts the fields the legacy form expects, and takes a redirect for success', async () => {
    const fetchMock = respond(redirect)
    const page = await submitLogin({ name: 'k3y', value: 't0ken' }, 'admin', 'p&ss word')

    expect(page).toEqual({ kind: 'passed' })
    const body = fetchMock.mock.calls[0]?.[1]?.body as URLSearchParams
    expect(Object.fromEntries(body)).toEqual({
      k3y: 't0ken',
      usernamefld: 'admin',
      passwordfld: 'p&ss word',
      login: '1',
    })
  })

  it.each([
    ['<html><body class="page-login">DNS Rebind attack</body></html>', 200, 'rejected'],
    ['<html><head><link href="/ui/themes/x/main.css"></head></html>', 200, 'passed'],
    ['<html></html>', 403, 'csrfFailed'],
    ['<html></html>', 502, 'unavailable'],
    ['<html><body>some other server</body></html>', 200, 'unavailable'],
  ])('classifies %s (%i) as %s', async (body, status, kind) => {
    respond(answer(body, status))
    expect((await submitLogin({ name: 'k', value: 'v' }, 'a', 'b')).kind).toBe(kind)
  })

  it('logs out, and fails when the firewall does', async () => {
    respond(redirect)
    await expect(endSession()).resolves.toBeUndefined()
    respond(answer('', 502))
    await expect(endSession()).rejects.toThrow('502')
  })
})
