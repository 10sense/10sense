import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { AuthServerOptions } from '@shared/zod/settings/authentication/servers.dto'
import { getJson, postJson } from '@/lib/api'
import { useAuthServersStore, wireForm } from '../servers'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const options: AuthServerOptions = {
  types: [
    { type: 'ldap', description: 'LDAP', fields: [] },
    {
      type: 'radius',
      description: 'Radius',
      fields: [
        {
          name: 'radius_protocol',
          label: 'Protocol',
          help: '',
          kind: 'select',
          default: 'PAP',
          options: [{ value: 'PAP', label: 'PAP' }],
        },
      ],
    },
    {
      type: 'totp',
      description: 'Local + Timebased One Time Password',
      fields: [
        {
          name: 'passwordFirst',
          label: 'Reverse',
          help: '',
          kind: 'checkbox',
          default: '',
          options: [],
        },
      ],
    },
  ],
  groups: ['admins', 'ops'],
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset().mockResolvedValue({ result: 'saved' })
})

describe('authentication servers', () => {
  it('lists the servers the plugin gives', async () => {
    const row = {
      id: 'a1',
      name: 'AD',
      type: 'ldap',
      description: 'LDAP',
      host: 'ad',
      editable: true,
    }
    vi.mocked(getJson).mockResolvedValue({ rows: [row] })
    const { list } = useAuthServersStore()
    await list.load()
    expect(getJson).toHaveBeenCalledWith('/tensense/auth_servers/search')
    expect(list.rows).toEqual([row])
  })

  it("starts a new server with the legacy form defaults and the connectors' own", async () => {
    vi.mocked(getJson).mockResolvedValue(options)
    const { editor } = useAuthServersStore()
    await editor.open()
    expect(getJson).toHaveBeenCalledTimes(1)
    expect(editor.detail?.id).toBeNull()
    expect(editor.detail?.form).toMatchObject({
      type: 'ldap',
      ldap_port: '389',
      ldap_protver: '3',
      radius_srvcs: 'both',
      radius_auth_port: '1812',
      sync_memberof_constraint: true,
      sync_create_local_users: false,
      sync_default_groups: [],
      radius_protocol: 'PAP',
      passwordFirst: false,
    })
    expect(editor.detail?.options.type).toEqual([
      { value: 'ldap', label: 'LDAP' },
      { value: 'radius', label: 'Radius' },
      { value: 'totp', label: 'Local + Timebased One Time Password' },
    ])
    expect(editor.detail?.options.sync_default_groups).toEqual([
      { value: 'admins', label: 'admins' },
      { value: 'ops', label: 'ops' },
    ])
    expect(editor.detail?.options.radius_protocol).toEqual([{ value: 'PAP', label: 'PAP' }])
  })

  it('reads a server: check boxes as booleans, groups as lists, and no secret', async () => {
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/tensense/auth_servers/options'
        ? options
        : {
            server: {
              type: 'ldap',
              name: 'AD',
              host: 'ad.example.com',
              ldap_read_properties: '1',
              sync_memberof: '0',
              sync_default_groups: ['ops'],
              ldap_bindpw_set: '1',
            },
          }
    )
    const { editor } = useAuthServersStore()
    await editor.open('a1')
    expect(getJson).toHaveBeenCalledWith('/tensense/auth_servers/get/{id}', { id: 'a1' })
    expect(editor.detail?.id).toBe('a1')
    expect(editor.detail?.form).toMatchObject({
      name: 'AD',
      host: 'ad.example.com',
      ldap_read_properties: true,
      sync_memberof: false,
      sync_default_groups: ['ops'],
      ldap_bindpw: '',
    })
  })

  it('adds a server, and sets one by its id', async () => {
    vi.mocked(getJson).mockResolvedValue(options)
    const store = useAuthServersStore()
    await store.editor.open()
    const form = { ...store.editor.detail!.form, name: 'New', host: 'h' }
    expect(await store.editor.save(form)).toBe(true)
    expect(postJson).toHaveBeenLastCalledWith(
      '/tensense/auth_servers/add',
      expect.objectContaining({ server: expect.objectContaining({ type: 'ldap', name: 'New' }) })
    )
    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/tensense/auth_servers/options' ? options : { server: { type: 'ldap', name: 'AD' } }
    )
    await store.editor.open('a1')
    await store.editor.save({ ...store.editor.detail!.form })
    expect(vi.mocked(postJson).mock.calls.at(-1)?.[0]).toBe('/tensense/auth_servers/set/{id}')
    expect(vi.mocked(postJson).mock.calls.at(-1)?.[2]).toEqual({ id: 'a1' })
  })

  it('shows what the plugin rejects at the field', async () => {
    vi.mocked(getJson).mockResolvedValue(options)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'server.host': 'The host name contains invalid characters.' },
    })
    const { editor } = useAuthServersStore()
    await editor.open()
    expect(await editor.save({ ...editor.detail!.form })).toBe(false)
    expect(editor.validations).toEqual({ host: 'The host name contains invalid characters.' })
  })

  it('checks the form with the plugin, as a save would, without saving', async () => {
    vi.mocked(getJson).mockResolvedValue(options)
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'server.ldap_authcn': 'This field is required.', 'server.nope': 'x' },
    })
    const { editor } = useAuthServersStore()
    await editor.open()
    const form = { ...editor.detail!.form, name: 'New' }
    // Only the fields of the form: a message on another could not be shown.
    expect(await editor.verify!(form)).toEqual({ ldap_authcn: 'This field is required.' })
    expect(vi.mocked(postJson).mock.calls.at(-1)?.[0]).toBe('/tensense/auth_servers/validate')

    vi.mocked(getJson).mockImplementation(async (path) =>
      path === '/tensense/auth_servers/options' ? options : { server: { type: 'ldap', name: 'AD' } }
    )
    await editor.open('a1')
    await editor.verify!({ ...editor.detail!.form })
    expect(vi.mocked(postJson).mock.calls.at(-1)?.[0]).toBe('/tensense/auth_servers/validate/{id}')
    expect(vi.mocked(postJson).mock.calls.at(-1)?.[2]).toEqual({ id: 'a1' })
  })

  it('removes a server by its id and reloads the list', async () => {
    vi.mocked(getJson).mockResolvedValue({ rows: [] })
    vi.mocked(postJson).mockResolvedValue({ result: 'deleted' })
    const { removal } = useAuthServersStore()
    expect(await removal.run('a1', 'AD')).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/tensense/auth_servers/del/{id}', {}, { id: 'a1' })
    expect(getJson).toHaveBeenCalledWith('/tensense/auth_servers/search')
  })

  it('fails the removal of a server the plugin does not know', async () => {
    vi.mocked(postJson).mockResolvedValue({ result: 'failed' })
    const { removal } = useAuthServersStore()
    expect(await removal.run('x', 'AD')).toBe(false)
  })
})

describe('wireForm', () => {
  const form = {
    type: 'radius',
    name: 'R',
    host: 'h',
    ldap_port: '389',
    radius_srvcs: 'auth',
    radius_auth_port: '1812',
    radius_acct_port: '1813',
    sync_memberof: true,
    sync_memberof_constraint: true,
    sync_default_groups: ['ops'],
    radius_protocol: 'PAP',
    passwordFirst: true,
  }

  it('sends the fields of its type only', () => {
    const body = wireForm(form, options)
    expect(body).toMatchObject({ type: 'radius', name: 'R', host: 'h', radius_auth_port: '1812' })
    expect(body).not.toHaveProperty('ldap_port')
    expect(body).not.toHaveProperty('sync_memberof_constraint')
    expect(body).not.toHaveProperty('passwordFirst')
    expect(Object.keys(body).filter((key) => key.includes('password_policy'))).toEqual([])
  })

  it('sends the password policy of the local database only, also while it is off', () => {
    const policy = {
      enable_password_policy_constraints: false,
      password_policy_duration: '90',
      password_policy_length: '12',
      password_policy_complexity: true,
      password_policy_compliance: false,
    }
    expect(
      wireForm({ ...form, ...policy, type: 'local', name: 'Local Database' }, options)
    ).toEqual({
      type: 'local',
      name: 'Local Database',
      enable_password_policy_constraints: '0',
      password_policy_duration: '90',
      password_policy_length: '12',
      password_policy_complexity: '1',
      password_policy_compliance: '0',
    })
  })

  it('sends the accounting port with both services only', () => {
    expect(wireForm(form, options)).not.toHaveProperty('radius_acct_port')
    expect(wireForm({ ...form, radius_srvcs: 'both' }, options)).toHaveProperty(
      'radius_acct_port',
      '1813'
    )
  })

  it('sends check boxes as 0/1, and the fields of the connector', () => {
    const body = wireForm(form, options)
    expect(body.sync_memberof).toBe('1')
    expect(body.radius_protocol).toBe('PAP')
    expect(wireForm({ ...form, type: 'totp' }, options)).toMatchObject({ passwordFirst: '1' })
  })
})
