import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { INVALID_HINT, isHeld, saveHint, verified } from '@/tests/saveButton'
import ServerEditor from '../ServerEditor.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const list = '/settings/authentication/servers'
const options = {
  types: [
    { type: 'ldap', description: 'LDAP', fields: [] },
    {
      type: 'radius',
      description: 'Radius',
      fields: [
        {
          name: 'radius_protocol',
          label: 'Protocol',
          help: 'How the password is sent.',
          kind: 'select',
          default: 'PAP',
          options: [
            { value: 'PAP', label: 'PAP' },
            { value: 'MSCHAPv2', label: 'MSCHAPv2' },
          ],
        },
      ],
    },
  ],
  groups: ['admins'],
}
const ldapServer = {
  type: 'ldap',
  name: 'Directory',
  host: 'ldap.example.com',
  ldap_port: '636',
  ldap_urltype: 'SSL - Encrypted',
  ldap_protver: '3',
  ldap_scope: 'subtree',
  ldap_authcn: 'ou=people',
  ldap_attr_user: 'cn',
  ldap_binddn: 'cn=bind',
  ldap_bindpw_set: '1',
  sync_default_groups: [],
}

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === '/tensense/auth_servers/options' ? options : { server: ldapServer }
    )
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
})

async function openDrawer(id?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(id ? `${list}/edit/${id}` : `${list}/create`)
  mount(ServerEditor, {
    props: { id },
    attachTo: document.body,
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { path: () => router.currentRoute.value.path }
}

const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.body.querySelector<E>(selector)
const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
const text = (el: Element | null | undefined) => el?.textContent?.trim()
const input = (name: string) => $<HTMLInputElement>(`#server-${name}`)
const labels = () =>
  all('.route-drawer input:not([type=hidden])').map((control) =>
    text((control as HTMLInputElement).labels?.[0])
  )
const button = (name: string) =>
  all('button').find((b): b is HTMLButtonElement => text(b) === name) as
    | HTMLButtonElement
    | undefined
/** Presses Save once the plugin's check of the form, which follows typing, has answered. */
async function save() {
  await verified()
  expect(isHeld()).toBe(false)
  button('Save')!.click()
  await flushPromises()
}
async function type(name: string, value: string) {
  const control = input(name)!
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}
async function choose(name: string, label: string) {
  input(name)!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  await flushPromises()
  all('[role=option]')
    .find((option) => text(option) === label)!
    .click()
  await flushPromises()
}

describe('ServerEditor', () => {
  it('adds an LDAP server, with the cards of its type', async () => {
    await openDrawer()
    expect(text($('.route-drawer h2'))).toBe('Add server')
    expect(all('.section-card > h3').map(text)).toEqual([
      'Server',
      'Bind credentials',
      'Search',
      'Users and groups',
    ])
    expect(labels()).toContain('Descriptive name')
    expect(labels()).toContain('Initial template')
    expect(labels()).not.toContain('Shared secret')
  })

  it('marks a missing field as the plugin does, and keeps Save disabled until it is filled', async () => {
    vi.mocked(postJson).mockImplementation(async (path, body) => {
      if (!String(path).includes('validate')) return { result: 'saved' }
      const { ldap_authcn: containers } = (body as { server: Record<string, string> }).server
      return containers
        ? { result: 'ok' }
        : { result: 'failed', validations: { 'server.ldap_authcn': 'This field is required.' } }
    })
    await openDrawer()
    await type('name', 'Directory')
    await type('host', 'ldap.example.com')
    // Marked as required, as every form of the app marks a field that the plugin says is missing.
    await vi.waitFor(() =>
      expect(text(input('ldap_authcn')!.closest('.field'))).toContain('(required)')
    )
    await verified()
    expect(saveHint()).toBe(INVALID_HINT)
    await type('ldap_authcn', 'ou=people')
    await verified()
    expect(isHeld()).toBe(false)
  })

  it('sets the port to that of the transport', async () => {
    await openDrawer()
    expect(input('ldap_port')!.value).toBe('389')
    await choose('ldap_urltype', 'SSL - Encrypted')
    expect(input('ldap_port')!.value).toBe('636')
  })

  it('sets the user attribute from the template', async () => {
    await openDrawer()
    await choose('ldap_tmpltype', 'Microsoft AD')
    expect(input('ldap_attr_user')!.value).toBe('sAMAccountName')
  })

  it('shows the fields of RADIUS, and those its connector adds, for that type', async () => {
    await openDrawer()
    await choose('type', 'Radius')
    expect(all('.section-card > h3').map(text)).toEqual(['Server', 'Users and groups', 'Options'])
    expect(labels()).toEqual(
      expect.arrayContaining([
        'Shared secret',
        'Authentication port',
        'Accounting port',
        'Protocol',
      ])
    )
    expect(labels()).not.toContain('Search scope')
  })

  it('sends only the fields of the type, and goes back to the list', async () => {
    const { path } = await openDrawer()
    await choose('type', 'Radius')
    await type('name', 'Radius 1')
    await type('host', '192.0.2.50')
    await type('radius_secret', 's3cret')
    await save()
    await vi.waitFor(() => expect(path()).toBe(list))
    const [url, body] = vi.mocked(postJson).mock.calls.at(-1)!
    expect(url).toBe('/tensense/auth_servers/add')
    expect(body).toMatchObject({
      server: {
        type: 'radius',
        name: 'Radius 1',
        host: '192.0.2.50',
        radius_secret: 's3cret',
        radius_protocol: 'PAP',
      },
    })
    expect(JSON.stringify(body)).not.toContain('ldap_')
  })

  it('shows what the plugin refuses at its field, and stays', async () => {
    // The check of the form passes; the save is refused, e.g. a name taken meanwhile.
    vi.mocked(postJson).mockImplementation(async (path) =>
      String(path).includes('validate')
        ? { result: 'ok' }
        : {
            result: 'failed',
            validations: {
              'server.name': 'An authentication server with the same name already exists.',
            },
          }
    )
    const { path } = await openDrawer()
    await type('name', 'Directory')
    await save()
    expect(text($('#server-name')!.closest('.field'))).toContain('same name already exists')
    expect(path()).toBe(`${list}/create`)
  })

  it('edits a server: its name and type stay, and no secret is shown', async () => {
    await openDrawer('a1')
    expect(getJson).toHaveBeenCalledWith('/tensense/auth_servers/get/{id}', { id: 'a1' })
    expect(text($('.route-drawer h2'))).toBe('Directory')
    expect(input('name')!.readOnly).toBe(true)
    expect(input('type')).toBeNull()
    expect(text($('.route-drawer'))).toContain('LDAP')
    expect(input('host')!.value).toBe('ldap.example.com')
    expect(input('ldap_bindpw')!.value).toBe('')
    expect(labels()).not.toContain('Initial template')
  })

  it('sets the server by its id', async () => {
    const { path } = await openDrawer('a1')
    await type('host', 'ldap2.example.com')
    await save()
    await vi.waitFor(() => expect(path()).toBe(list))
    const [url, body, params] = vi.mocked(postJson).mock.calls.at(-1)!
    expect(url).toBe('/tensense/auth_servers/set/{id}')
    expect(body).toMatchObject({ server: { host: 'ldap2.example.com' } })
    expect(params).toEqual({ id: 'a1' })
  })

  it('removes a server once confirmed', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const { path } = await openDrawer('a1')
    button('Remove server')!.click()
    await flushPromises()
    all('button')
      .filter((b) => text(b) === 'Remove server')
      .at(-1)!
      .click()
    await vi.waitFor(() => expect(path()).toBe(list))
    expect(postJson).toHaveBeenCalledWith('/tensense/auth_servers/del/{id}', {}, { id: 'a1' })
  })
})

describe('ServerEditor of the local database', () => {
  const policy = {
    type: 'local',
    name: 'Local Database',
    enable_password_policy_constraints: '1',
    password_policy_duration: '90',
    password_policy_length: '12',
    password_policy_complexity: '1',
    password_policy_compliance: '0',
  }
  const dependent = [
    'Duration',
    'Minimum length',
    'Enable complexity requirements',
    'Require SHA-512 password hashing',
  ]
  const answer = (server: Record<string, string>) =>
    vi
      .mocked(getJson)
      .mockImplementation(async (path) =>
        path === '/tensense/auth_servers/options' ? options : { server }
      )
  const togglePolicy = async () => {
    input('enable_password_policy_constraints')!.click()
    await flushPromises()
  }

  it('has the password policy, and is not renamed or removed', async () => {
    answer(policy)
    await openDrawer('local')
    expect(getJson).toHaveBeenCalledWith('/tensense/auth_servers/get/{id}', { id: 'local' })
    expect(text($('.route-drawer h2'))).toBe('Local Database')
    expect(all('.section-card > h3').map(text)).toEqual(['Password policy'])
    expect(labels()).toEqual(['Enable password policy constraints', ...dependent])
    expect(button('Remove server')).toBeUndefined()
  })

  it('shows the constraints only while the policy is on, and keeps them when it is off', async () => {
    answer(policy)
    const { path } = await openDrawer('local')
    await togglePolicy()
    expect(labels()).toEqual(['Enable password policy constraints'])
    await togglePolicy()
    expect(labels()).toEqual(['Enable password policy constraints', ...dependent])
    await togglePolicy()
    await save()
    await vi.waitFor(() => expect(path()).toBe(list))
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/auth_servers/set/{id}',
      { server: { ...policy, enable_password_policy_constraints: '0' } },
      { id: 'local' }
    )
  })

  it('offers the durations of the legacy form, and a stored one that is another', async () => {
    answer({ ...policy, password_policy_duration: '60' })
    await openDrawer('local')
    input('password_policy_duration')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await flushPromises()
    expect(all('[role=option]').map(text)).toEqual([
      'Disable',
      '30 days',
      '90 days',
      '180 days',
      '360 days',
      '60 days',
    ])
  })

  it('says who must change their password', async () => {
    answer(policy)
    await openDrawer('local')
    for (const name of ['password_policy_duration', 'password_policy_compliance']) {
      const help = input(name)!.closest('.field')!.querySelector<HTMLElement>('button')!
      help.click()
      await vi.waitFor(() =>
        expect(text($(`#server-${name}-help`))).toContain('must change it at their next sign-in')
      )
      help.click()
      await flushPromises()
    }
  })
})
