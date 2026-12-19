import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders } from 'axios'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', () => api)
const download = vi.hoisted(() => ({ saveBase64: vi.fn() }))
vi.mock('@/lib/download', async (original) => ({
  ...(await original<typeof import('@/lib/download')>()),
  saveBase64: download.saveBase64,
}))

import {
  exportForm,
  exportValidator,
  inapplicable,
  useOpenvpnClientExportStore,
  type ExportTemplate,
} from '../clientExport'

// As a 26.7 firewall answers (seeded with tools/seed_openvpn.php).
const RW = '7eb9ac2b-45ff-4851-9b0b-6bcc0bb9d5f9'
const providers = {
  [RW]: {
    name: 'Road warriors udp:1194',
    mode: 'server_tls_user',
    vpnid: RW,
    hostname: null,
    template: null,
    local_port: '1194',
    random_local_port: '1',
    validate_server_cn: '1',
    cryptoapi: null,
    auth_nocache: null,
    static_challenge: null,
    plain_config: null,
  },
  legacy: {
    name: 'server tcp:443',
    mode: '',
    vpnid: '3',
    hostname: 'vpn.example.com,198.51.100.7',
    template: 'PlainOpenVPN',
    local_port: '443',
    random_local_port: '0',
    validate_server_cn: '1',
    cryptoapi: '1',
    auth_nocache: '0',
    static_challenge: '0',
    plain_config: 'verb 4',
  },
}
const allOptions = [
  'plain_config',
  'p12_password',
  'random_local_port',
  'auth_nocache',
  'cryptoapi',
  'static_challenge',
]
const templatesAnswer = {
  ArchiveOpenVPN: { name: 'Archive', supportedOptions: allOptions },
  PlainOpenVPN: {
    name: 'File Only',
    supportedOptions: allOptions.filter((option) => option !== 'p12_password'),
  },
  ViscosityVisz: { name: 'Viscosity (visz)', supportedOptions: allOptions },
}
const accountsAnswer = {
  '': { description: '(none) Exclude certificate from export', users: [] },
  abc: { description: 'grace.staff', users: ['grace.staff'] },
}

function answering(answers: Record<string, unknown>) {
  api.getJson.mockImplementation((path: string) => Promise.resolve(answers[path]))
}

async function loaded() {
  answering({
    '/openvpn/export/providers': providers,
    '/openvpn/export/templates': templatesAnswer,
    '/openvpn/export/accounts/{vpnid}': accountsAnswer,
  })
  const store = useOpenvpnClientExportStore()
  await store.sources.load()
  return store
}

describe('OpenVPN client export store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('lists the servers and the export types in the firewall’s order', async () => {
    const store = await loaded()
    expect(store.servers.map((server) => [server.id, server.name])).toEqual([
      [RW, 'Road warriors udp:1194'],
      ['legacy', 'server tcp:443'],
    ])
    expect(store.templates.map((template) => template.id)).toEqual([
      'ArchiveOpenVPN',
      'PlainOpenVPN',
      'ViscosityVisz',
    ])
  })

  it('reads no server from the empty array PHP sends', async () => {
    answering({ '/openvpn/export/providers': [], '/openvpn/export/templates': templatesAnswer })
    const store = useOpenvpnClientExportStore()
    await store.sources.load()
    expect(store.sources.error).toBeNull()
    expect(store.servers).toEqual([])
  })

  it('fills the form from the presets, the first export type when none is saved', async () => {
    const store = await loaded()
    const [fresh, saved] = store.servers
    expect(exportForm(fresh!, store.templates)).toEqual({
      server: RW,
      template: 'ArchiveOpenVPN',
      hostname: [],
      local_port: '1194',
      random_local_port: true,
      p12_password: '',
      p12_password_confirm: '',
      validate_server_cn: true,
      cryptoapi: false,
      auth_nocache: false,
      static_challenge: false,
      plain_config: '',
    })
    expect(exportForm(saved!, store.templates)).toMatchObject({
      template: 'PlainOpenVPN',
      hostname: ['vpn.example.com', '198.51.100.7'],
      local_port: '443',
      random_local_port: false,
      cryptoapi: true,
      plain_config: 'verb 4',
    })
  })

  it('loads a server’s certificates, the export without one first', async () => {
    const store = await loaded()
    await store.accounts.load(RW)
    expect(api.getJson).toHaveBeenCalledWith('/openvpn/export/accounts/{vpnid}', { vpnid: RW })
    expect(store.accounts.data).toEqual([
      { certref: '', description: '(none) Exclude certificate from export', users: [] },
      { certref: 'abc', description: 'grace.staff', users: ['grace.staff'] },
    ])
  })

  it('posts the presets and saves the file the firewall made', async () => {
    const store = await loaded()
    const form = {
      ...exportForm(store.servers[0]!, store.templates),
      hostname: ['vpn.example.com', '198.51.100.7'],
      p12_password: 'secret',
      p12_password_confirm: 'secret',
    }
    api.postJson.mockResolvedValue({
      result: 'ok',
      changed: true,
      filename: 'Road_warriors_grace.zip',
      filetype: 'application/zip',
      content: 'UEsDBA==',
    })
    expect(
      await store.download.run(form, { certref: 'abc', description: 'grace', users: [] })
    ).toBe(true)
    expect(api.postJson).toHaveBeenCalledWith(
      '/openvpn/export/download/{vpnid}/{certref}',
      {
        openvpn_export: {
          template: 'ArchiveOpenVPN',
          hostname: 'vpn.example.com,198.51.100.7',
          local_port: '1194',
          random_local_port: '1',
          p12_password: 'secret',
          validate_server_cn: '1',
          cryptoapi: '0',
          auth_nocache: '0',
          static_challenge: '0',
          plain_config: '',
        },
      },
      { vpnid: RW, certref: 'abc' }
    )
    expect(download.saveBase64).toHaveBeenCalledWith('UEsDBA==', 'Road_warriors_grace.zip')
    // The firewall saved the presets: the server now brings them, never the password.
    expect(store.servers[0]!.presets).toMatchObject({ hostname: 'vpn.example.com,198.51.100.7' })
    expect(store.servers[0]!.presets).not.toHaveProperty('p12_password')
  })

  it('exports without a certificate on the server’s own path', async () => {
    const store = await loaded()
    api.postJson.mockResolvedValue({ result: 'ok', filename: 'rw.ovpn', content: 'Y2xpZW50' })
    const form = {
      ...exportForm(store.servers[0]!, store.templates),
      hostname: ['vpn.example.com'],
    }
    await store.download.run(form, { certref: '', description: '', users: [] })
    expect(api.postJson).toHaveBeenCalledWith(
      '/openvpn/export/download/{vpnid}',
      expect.anything(),
      { vpnid: RW }
    )
  })

  it('leaves out the password where the export type does not take it', async () => {
    const store = await loaded()
    api.postJson.mockResolvedValue({ result: 'ok', filename: 'x.ovpn', content: 'eA==' })
    const form = {
      ...exportForm(store.servers[1]!, store.templates),
      p12_password: 'typed before',
    }
    await store.download.run(form, { certref: '', description: '', users: [] })
    const [, body] = api.postJson.mock.calls[0]!
    expect((body as { openvpn_export: object }).openvpn_export).not.toHaveProperty('p12_password')
  })

  it('shows the firewall’s messages by field, and saves nothing', async () => {
    const store = await loaded()
    api.postJson.mockResolvedValue({
      result: 'failed',
      changed: true,
      validations: { 'openvpn_export.hostname': 'A value is required.' },
    })
    const form = exportForm(store.servers[0]!, store.templates)
    expect(await store.download.run(form, { certref: '', description: '', users: [] })).toBe(false)
    expect(store.validations).toEqual({ hostname: 'A value is required.' })
    expect(download.saveBase64).not.toHaveBeenCalled()
  })

  it('says so when the firewall answers without a file', async () => {
    const store = await loaded()
    api.postJson.mockResolvedValue({ result: 'ok', changed: false })
    const form = { ...exportForm(store.servers[0]!, store.templates), hostname: ['h.example'] }
    // As on the page, where `ActionError` shows the error.
    store.download.attach()
    expect(await store.download.run(form, { certref: '', description: '', users: [] })).toBe(false)
    expect(store.download.error).toContainEqual({ key: 'vpn.openvpn_export.errors.no_file' })
  })

  it('shows the firewall’s refusal of a certificate verbatim', async () => {
    const store = await loaded()
    const response = {
      status: 500,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { errorMessage: 'Certificate does not belong to server CA' },
    }
    api.postJson.mockRejectedValue(new AxiosError('500', '500', undefined, undefined, response))
    const form = { ...exportForm(store.servers[0]!, store.templates), hostname: ['h.example'] }
    store.download.attach()
    await store.download.run(form, { certref: 'srv', description: 'server', users: [] })
    expect(store.download.error).toEqual([{ text: 'Certificate does not belong to server CA' }])
  })
})

describe('client export form', () => {
  const templates: ExportTemplate[] = [
    { id: 'ArchiveOpenVPN', name: 'Archive', options: allOptions },
    {
      id: 'PlainOpenVPN',
      name: 'File Only',
      options: allOptions.filter((option) => option !== 'p12_password'),
    },
    { id: 'Bare', name: 'Bare', options: [] },
  ]

  it('hides what the export type does not take', () => {
    expect(inapplicable({ template: 'ArchiveOpenVPN', cryptoapi: false }, templates)).toEqual([])
    expect(inapplicable({ template: 'PlainOpenVPN', cryptoapi: false }, templates)).toEqual([
      'p12_password',
      'p12_password_confirm',
    ])
    expect(inapplicable({ template: 'Bare', cryptoapi: true }, templates)).toEqual([
      'random_local_port',
      'cryptoapi',
      'auth_nocache',
      'static_challenge',
      'plain_config',
      'p12_password',
      'p12_password_confirm',
    ])
  })

  it('hides the password while the key stays in the Windows store', () => {
    expect(inapplicable({ template: 'ArchiveOpenVPN', cryptoapi: true }, templates)).toEqual([
      'p12_password',
      'p12_password_confirm',
    ])
  })

  it('requires a host and a port, and the password typed twice alike', () => {
    const form = {
      server: 'a',
      template: 'ArchiveOpenVPN',
      hostname: [],
      local_port: '',
      p12_password: 'one',
      p12_password_confirm: 'two',
    }
    expect(Object.keys(exportValidator.check(form))).toEqual([
      'hostname',
      'local_port',
      'p12_password_confirm',
    ])
    expect(
      exportValidator.check(
        { ...form, hostname: ['vpn.example.com', '198.51.100.7'], local_port: '1194' },
        ['p12_password', 'p12_password_confirm']
      )
    ).toEqual({})
    expect(exportValidator.check({ ...form, local_port: '70000' }).local_port).toEqual({
      key: 'app.validation.port',
    })
  })
})
