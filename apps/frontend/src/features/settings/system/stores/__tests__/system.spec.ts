import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { useManagementSettingsStore } from '../management'
import { useGeneralSettingsStore } from '../general'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), RECONFIGURE_TIMEOUT: 120_000 }))

const list = (...entries: [key: string, selected: 0 | 1][]) =>
  Object.fromEntries(
    entries.map(([key, selected]) => [key, { value: key.toUpperCase(), selected }])
  )

const ssh = {
  enablesshd: '1',
  sshport: '',
  sshinterfaces: list(['lan', 1], ['wan', 1]),
  sshdpermitrootlogin: '0',
  sshpasswordauth: '1',
  ssh_kex: [],
  ssh_ciphers: [],
  ssh_macs: [],
  ssh_keys: [],
  ssh_keysig: [],
  ssh_rekeylimit: list(['', 1], ['1G', 0]),
}

const SET = '/tensense/settings/set'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(getJson)
    .mockReset()
    .mockResolvedValue({ settings: { management: { ssh } } })
  vi.mocked(postJson)
    .mockReset()
    .mockImplementation(async (path) => (path === SET ? { result: 'saved' } : { status: 'ok' }))
})

describe('system settings of the os-10sense plugin', () => {
  it('reads flags, texts and choices into the form', async () => {
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    expect(tab.loadError).toBeNull()
    expect(tab.form).toMatchObject({
      enablesshd: true,
      sshport: '',
      sshinterfaces: ['lan', 'wan'],
      sshdpermitrootlogin: false,
      ssh_kex: [],
      ssh_rekeylimit: '',
    })
    expect(tab.options?.sshinterfaces).toEqual([
      { value: 'lan', label: 'LAN' },
      { value: 'wan', label: 'WAN' },
    ])
  })

  it('saves only the changed fields, in wire form, and applies them', async () => {
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    tab.form!.sshport = '2222'
    tab.form!.sshdpermitrootlogin = true
    tab.form!.sshinterfaces = ['lan']
    expect(await tab.save()).toBe(true)
    expect(vi.mocked(postJson).mock.calls.map(([path, body]) => [path, body])).toEqual([
      [
        SET,
        {
          settings: {
            management: {
              ssh: { sshport: '2222', sshdpermitrootlogin: '1', sshinterfaces: 'lan' },
            },
          },
        },
      ],
      ['/tensense/settings/reconfigure', {}],
    ])
  })

  it('does not send a saved change again', async () => {
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    tab.form!.sshport = '2222'
    await tab.save()
    vi.mocked(postJson).mockClear()
    await tab.save()
    expect(vi.mocked(postJson).mock.calls[0]![1]).toEqual({ settings: { management: { ssh: {} } } })
  })

  it('puts the validations of the firewall on their fields, and applies nothing', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'settings.management.ssh.sshport': 'Bad port.' },
    })
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    tab.form!.sshport = 'x'
    expect(await tab.save()).toBe(false)
    expect(tab.validations).toEqual({ sshport: 'Bad port.' })
    expect(postJson).toHaveBeenCalledTimes(1)
  })

  it('leaves out a field the user may not access', async () => {
    vi.mocked(getJson).mockResolvedValue({
      settings: {
        general: { identity: { hostname: 'fw', domain: 'lan', timezone: list(['utc', 1]) } },
      },
    })
    const tab = useGeneralSettingsStore().identity
    await tab.load()
    expect(tab.loadError).toBeNull()
    expect(Object.keys(tab.form!)).toEqual(['hostname', 'domain', 'timezone'])
  })

  it('fails as an ordinary load when the plugin does not serve the endpoint', async () => {
    const response = { status: 404, statusText: '', headers: {}, data: {} }
    vi.mocked(getJson).mockRejectedValue(
      new AxiosError('404', undefined, undefined, undefined, {
        ...response,
        config: { headers: new AxiosHeaders() },
      })
    )
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    expect(tab.loadError).not.toBeNull()
    expect(tab.form).toBeNull()
  })

  it('fails as an ordinary load when an older plugin does not serve the tab', async () => {
    vi.mocked(getJson).mockResolvedValue({ settings: { management: {} } })
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    expect(tab.loadError).not.toBeNull()
    expect(tab.form).toBeNull()
  })

  it('has the firewall check what a save would send, and saves and applies nothing', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'settings.management.ssh.sshport': 'Bad port.' },
    })
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    tab.form!.sshport = 'x'
    expect(await tab.verify!(tab.form!)).toEqual({ sshport: 'Bad port.' })
    expect(vi.mocked(postJson).mock.calls).toEqual([
      ['/tensense/settings/validate', { settings: { management: { ssh: { sshport: 'x' } } } }],
    ])
    expect(tab.pending).toBe(false)
  })

  it('stops checking on a firewall whose plugin has no check', async () => {
    vi.mocked(postJson).mockRejectedValue(
      new AxiosError('no', '404', undefined, undefined, { status: 404, data: {} } as AxiosResponse)
    )
    const tab = useManagementSettingsStore().ssh
    await tab.load()
    expect(await tab.verify!(tab.form!)).toBeNull()
    expect(tab.verify).toBeUndefined()
  })
})
