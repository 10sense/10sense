import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { bus, type Notification } from '@/lib/bus'
import { rendered } from '@/tests/messages'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useWirelessStore, type CloneSource } from '../wireless'

const row = {
  uuid: 'a',
  if: 'ath0',
  mode: 'hostap',
  '%mode': 'Access Point',
  descr: 'Office',
  cloneif: 'ath0_wlan1',
  use_common: '1',
  ssid: 'office',
  'wpa.passphrase': 'secret-psk',
  'wep.keys': 'secret-wep',
  auth_server_shared_secret: 'secret-radius',
}
const source: CloneSource = {
  id: 'a',
  device: 'ath0_wlan1',
  form: {
    cloneif: 'ath0_wlan1',
    if: 'ath0',
    descr: 'Office',
    use_common: true,
    channel: '6',
    'wpa.enable': true,
    'wpa.passphrase': 'secret-psk',
  },
}
const set = '/interfaces/wireless_settings/set'
const add = '/interfaces/wireless_settings/add_item'
const callsTo = (path: string) => api.postJson.mock.calls.filter(([called]) => called === path)

const notified: Notification[] = []
const listen = (notification: Notification) => void notified.push(notification)

describe('Wireless store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.resetAllMocks()
    api.postSearch.mockResolvedValue({ rows: [row] })
    notified.length = 0
    bus.on('notify', listen)
  })
  afterEach(() => bus.off('notify', listen))

  it('lists the devices without the secrets the answer has', async () => {
    const { list } = useWirelessStore()
    await list.load()
    expect(list.rows).toEqual([
      {
        id: 'a',
        device: 'ath0_wlan1',
        parent: 'ath0',
        mode: 'Access Point',
        ssid: 'office',
        common: true,
        description: 'Office',
      },
    ])
    expect(JSON.stringify(list)).not.toContain('secret')
  })

  it('clones a device under a name of the firewall, then moves the common settings', async () => {
    api.postJson.mockResolvedValueOnce({ result: 'saved', uuid: 'b' })
    api.postJson.mockResolvedValueOnce({ result: 'saved' })
    const store = useWirelessStore()
    expect(await store.clone.run(source, 'Copy', true)).toBe(true)
    expect(api.postJson.mock.calls).toEqual([
      [
        add,
        {
          wireless: {
            if: 'ath0',
            descr: 'Copy',
            use_common: '0',
            channel: '6',
            wpa: { enable: '1', passphrase: 'secret-psk' },
          },
        },
      ],
      [set, { wireless: { clone: { a: { use_common: '0' }, b: { use_common: '1' } } } }],
    ])
    expect(store.cloned).toBe('b')
    expect(store.apply.pending).toBe(true)
    expect(api.postSearch).toHaveBeenCalledOnce()
    expect(notified.filter(({ severity }) => severity === 'warning')).toEqual([])
  })

  it('leaves the common settings where they are if not asked to move them', async () => {
    api.postJson.mockResolvedValue({ result: 'saved', uuid: 'b' })
    await useWirelessStore().clone.run(source, 'Copy', false)
    expect(callsTo(add)).toHaveLength(1)
    expect(callsTo(set)).toHaveLength(0)
  })

  it.each([
    ['refuses', () => Promise.resolve({ result: 'failed', validations: { x: 'Not now.' } })],
    ['fails', () => Promise.reject(new Error('down'))],
  ])('keeps the clone and warns when moving the common settings %s', async (_, answer) => {
    api.postJson.mockResolvedValueOnce({ result: 'saved', uuid: 'b' })
    api.postJson.mockImplementationOnce(answer)
    const store = useWirelessStore()
    expect(await store.clone.run(source, 'Copy', true)).toBe(true)
    expect(store.cloned).toBe('b')
    expect(store.apply.pending).toBe(true)
    const warning = notified.find(({ severity }) => severity === 'warning')
    expect(rendered(warning?.message)).toContain('The clone was added, but does not set the radio.')
  })

  it('says why the firewall refused the clone, and moves nothing', async () => {
    api.postJson.mockResolvedValue({
      result: 'failed',
      validations: { 'wireless.ssid': 'No newlines.' },
    })
    const store = useWirelessStore()
    expect(await store.clone.run(source, 'Copy', true)).toBe(false)
    expect(rendered(store.clone.error)).toBe('Could not clone ath0_wlan1. No newlines.')
    expect(callsTo(set)).toHaveLength(0)
    expect(store.apply.pending).toBe(false)
  })
})
