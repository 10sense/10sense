import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { getJson, postJson } from '@/lib/api'
import { useManagementSettingsStore } from '../system/management'
import { useGeneralSettingsStore } from '../system/general'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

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
    await tab.settings.load()
    expect(tab.settings.loadError).toBeNull()
    expect(tab.settings.form).toMatchObject({
      enablesshd: true,
      sshport: '',
      sshinterfaces: ['lan', 'wan'],
      sshdpermitrootlogin: false,
      ssh_kex: [],
      ssh_rekeylimit: '',
    })
    expect(tab.settings.options?.sshinterfaces).toEqual([
      { value: 'lan', label: 'LAN' },
      { value: 'wan', label: 'WAN' },
    ])
  })

  it('saves only the changed fields, in wire form, and applies them', async () => {
    const tab = useManagementSettingsStore().ssh
    await tab.settings.load()
    tab.settings.form!.sshport = '2222'
    tab.settings.form!.sshdpermitrootlogin = true
    tab.settings.form!.sshinterfaces = ['lan']
    expect(await tab.settings.save()).toBe(true)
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
    await tab.settings.load()
    tab.settings.form!.sshport = '2222'
    await tab.settings.save()
    vi.mocked(postJson).mockClear()
    await tab.settings.save()
    expect(vi.mocked(postJson).mock.calls[0]![1]).toEqual({ settings: { management: { ssh: {} } } })
  })

  it('puts the validations of the firewall on their fields, and applies nothing', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'settings.management.ssh.sshport': 'Bad port.' },
    })
    const tab = useManagementSettingsStore().ssh
    await tab.settings.load()
    tab.settings.form!.sshport = 'x'
    expect(await tab.settings.save()).toBe(false)
    expect(tab.settings.validations).toEqual({ sshport: 'Bad port.' })
    expect(postJson).toHaveBeenCalledTimes(1)
  })

  it('leaves out a field the user may not access', async () => {
    vi.mocked(getJson).mockResolvedValue({
      settings: {
        general: { identity: { hostname: 'fw', domain: 'lan', timezone: list(['utc', 1]) } },
      },
    })
    const tab = useGeneralSettingsStore().identity
    await tab.settings.load()
    expect(tab.settings.loadError).toBeNull()
    expect(Object.keys(tab.settings.form!)).toEqual(['hostname', 'domain', 'timezone'])
  })

  it('is missing when the firewall has no such endpoint', async () => {
    const response = { status: 404, statusText: '', headers: {}, data: {} }
    vi.mocked(getJson).mockRejectedValue(
      new AxiosError('404', undefined, undefined, undefined, {
        ...response,
        config: { headers: new AxiosHeaders() },
      })
    )
    const tab = useManagementSettingsStore().ssh
    await tab.settings.load()
    expect(tab.missing).toBe(true)
  })

  it('is not missing when the firewall cannot be reached', async () => {
    vi.mocked(getJson).mockRejectedValue(new Error('down'))
    const tab = useManagementSettingsStore().ssh
    await tab.settings.load()
    expect(tab.missing).toBe(false)
    expect(tab.settings.loadError).not.toBeNull()
  })

  it('has the firewall check what a save would send, and saves and applies nothing', async () => {
    vi.mocked(postJson).mockResolvedValue({
      result: 'failed',
      validations: { 'settings.management.ssh.sshport': 'Bad port.' },
    })
    const tab = useManagementSettingsStore().ssh
    await tab.settings.load()
    tab.settings.form!.sshport = 'x'
    expect(await tab.settings.verify!(tab.settings.form!)).toEqual({ sshport: 'Bad port.' })
    expect(vi.mocked(postJson).mock.calls).toEqual([
      ['/tensense/settings/validate', { settings: { management: { ssh: { sshport: 'x' } } } }],
    ])
    expect(tab.settings.pending).toBe(false)
  })

  it('stops checking on a firewall whose plugin has no check', async () => {
    vi.mocked(postJson).mockRejectedValue(
      new AxiosError('no', '404', undefined, undefined, { status: 404, data: {} } as AxiosResponse)
    )
    const tab = useManagementSettingsStore().ssh
    await tab.settings.load()
    expect(await tab.settings.verify!(tab.settings.form!)).toBeNull()
    expect(tab.settings.verify).toBeUndefined()
  })
})
