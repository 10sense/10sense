import { afterEach, describe, expect, it } from 'vitest'
import { issueKey, probe } from '../instance'
import { startFakeFirewall, type FakeFirewallOptions } from './fakeFirewall'

const open: Awaited<ReturnType<typeof startFakeFirewall>>[] = []
async function fake(options?: FakeFirewallOptions) {
  const firewall = await startFakeFirewall(options)
  open.push(firewall)
  return firewall
}
afterEach(async () => {
  await Promise.all(open.splice(0).map((f) => f.close()))
})

/** An address nothing listens on. */
async function deadUrl() {
  const firewall = await startFakeFirewall()
  await firewall.close()
  return firewall.url
}

describe('issueKey', () => {
  const issue = (url: string) => issueKey(url, 'root', 'opnsense')

  it('issues a key', async () => {
    const { url } = await fake()
    expect(await issue(url)).toEqual({ key: 'K+/=', secret: 'S+/=' })
  })

  it('uses the cookie set at login', async () => {
    const { url, requests } = await fake()
    await issue(url)
    const addKey = requests.find((r) => r.url.startsWith('/api/auth/user/add_api_key/'))
    expect(addKey?.cookie).toContain('PHPSESSID=after')
    expect(addKey?.cookie).not.toContain('PHPSESSID=before')
  })

  it('always signs out', async () => {
    const ok = await fake()
    await issue(ok.url)
    expect(ok.requests.at(-1)?.url).toBe('/index.php?logout')

    const denied = await fake({ addKey: 'forbidden' })
    await expect(issue(denied.url)).rejects.toMatchObject({ code: 'key_denied' })
    expect(denied.requests.at(-1)?.url).toBe('/index.php?logout')
  })

  it('sends special characters intact', async () => {
    const { url, requests } = await fake({ username: 'dom/user', password: 'a&b+ü' })
    await issueKey(url, 'dom/user', 'a&b+ü')
    const form = new URLSearchParams(requests.find((r) => r.method === 'POST')?.body)
    expect(form.get('usernamefld')).toBe('dom/user')
    expect(form.get('passwordfld')).toBe('a&b+ü')
    expect(requests.some((r) => r.url.endsWith('/dom%2Fuser'))).toBe(true)
  })

  it('sends an e-mail style username as OPNsense reads it', async () => {
    const username = 'a.b+c@example.com'
    const { url } = await fake({ username })
    await expect(issueKey(url, username, 'opnsense')).resolves.toMatchObject({ key: 'K+/=' })
  })

  it('reports a redirecting address', async () => {
    const { url } = await fake({ loginPage: 'redirect' })
    await expect(issue(url)).rejects.toMatchObject({
      code: 'url_redirects',
      status: 422,
      extra: { detail: 'https://fw01' },
    })
  })

  it.each<[string, FakeFirewallOptions, string]>([
    ['an error page instead of the form', { loginPage: 'error' }, 'login_rejected'],
    ['an error page after login', { login: 'error' }, 'login_rejected'],
    ['a page that is not OPNsense', { loginPage: 'other' }, 'not_opnsense'],
    ['a wrong password', { password: 'other' }, 'invalid_credentials'],
    ['a failed CSRF check', { login: 'csrf' }, 'csrf_failed'],
    ['a forced password change', { login: 'passwordChange' }, 'password_change_required'],
    ['a 403 for the key', { addKey: 'forbidden' }, 'key_denied'],
    ['a redirect for the key', { addKey: 'redirect' }, 'key_denied'],
    ['a failed key', { addKey: 'failed' }, 'key_issue_failed'],
  ])('reports %s', async (_, options, code) => {
    const { url } = await fake(options)
    await expect(issue(url)).rejects.toMatchObject({ code, status: 422 })
  })

  it("passes on the firewall's error text", async () => {
    const { url } = await fake({ loginPage: 'error' })
    await expect(issue(url)).rejects.toMatchObject({
      extra: { detail: 'A potential DNS Rebind attack has been detected.' },
    })
  })

  it('reports an unreachable firewall', async () => {
    await expect(issue(await deadUrl())).rejects.toMatchObject({
      code: 'firewall_unreachable',
      status: 502,
    })
  })
})

describe('probe', () => {
  it.each([
    [200, 'online'],
    [403, 'online'],
    [401, 'key_rejected'],
    [500, 'offline'],
    [302, 'offline'],
  ])('reads %i as %s', async (apiStatus, expected) => {
    const { url } = await fake({ apiStatus })
    expect(await probe(url, 'k', 's')).toBe(expected)
  })

  it('sends the key to the system information endpoint', async () => {
    const { url, requests } = await fake()
    expect(await probe(url, 'K+/=', 'S+/=')).toBe('online')
    expect(requests[0]?.url).toBe('/api/diagnostics/system/system_information')
  })

  it('reports an unreachable firewall as offline', async () => {
    expect(await probe(await deadUrl(), 'k', 's')).toBe('offline')
  })
})
