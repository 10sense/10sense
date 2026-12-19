import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', () => api)
const download = vi.hoisted(() => ({ saveText: vi.fn() }))
vi.mock('@/lib/download', async (original) => ({
  ...(await original<typeof import('@/lib/download')>()),
  saveText: download.saveText,
}))

import { useIpsecServiceStore } from '../service'
import { useIpsecSettingsStore } from '../settings'

const option = (value: string, selected: number) => ({ value, selected })

/** What settings/get answers, trimmed to the fields under test. */
const answer = {
  ipsec: {
    general: {
      preferred_oldsa: '0',
      disablevpnrules: '1',
      passthrough_networks: '10.0.0.0/24,10.1.0.0/24',
      user_source: { 'Local Database': option('Local Database', 1), radius: option('RADIUS', 0) },
      local_group: { '': option('None', 1), admins: option('admins', 0) },
    },
    charon: {
      threads: '16',
      ikesa_table_size: '32',
      ikesa_table_segments: '4',
      init_limit_half_open: '1000',
      retry_initiate_interval: '30',
      retransmit_timeout: '4.5',
      syslog: {
        daemon: { ike_name: '1', ike: { '-1': option('mute', 0), '1': option('basic', 1) } },
      },
      plugins: {
        'eap-radius': { servers: { radius: option('RADIUS', 1) }, accounting: '1' },
        'xauth-pam': { pam_service: 'ipsec' },
      },
    },
  },
}

describe('IPsec settings store', () => {
  beforeEach(() => {
    // The pending flags are kept in localStorage.
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('reads the general and charon nodes', async () => {
    api.getJson.mockResolvedValue(answer)
    const { form } = useIpsecSettingsStore()
    await form.load()
    expect(api.getJson).toHaveBeenCalledWith('/ipsec/settings/get')
    expect(form.form).toMatchObject({
      'general.preferred_oldsa': false,
      'general.disablevpnrules': true,
      'general.passthrough_networks': ['10.0.0.0/24', '10.1.0.0/24'],
      'general.user_source': ['Local Database'],
      'general.local_group': '',
      'charon.threads': '16',
      'charon.retransmit_timeout': '4.5',
      'charon.syslog.daemon.ike_name': true,
      'charon.syslog.daemon.ike': '1',
      'charon.plugins.eap-radius.servers': ['radius'],
      'charon.plugins.eap-radius.accounting': true,
      'charon.plugins.xauth-pam.pam_service': 'ipsec',
    })
    expect(form.options?.['general.user_source']).toEqual([
      { value: 'Local Database', label: 'Local Database' },
      { value: 'radius', label: 'RADIUS' },
    ])
  })

  it('saves nested under ipsec and leaves the change to IPsec’s Apply', async () => {
    api.getJson.mockResolvedValue(answer)
    const { form } = useIpsecSettingsStore()
    await form.load()
    form.form!['charon.plugins.eap-radius.accounting'] = false
    form.form!['general.passthrough_networks'] = ['192.168.1.0/24']
    api.postJson.mockResolvedValueOnce({ result: 'saved' })

    expect(await form.save()).toBe(true)
    expect(api.postJson).toHaveBeenCalledTimes(1)
    const [path, body] = api.postJson.mock.calls[0]!
    expect(path).toBe('/ipsec/settings/set')
    expect(body).toMatchObject({
      ipsec: {
        general: { passthrough_networks: '192.168.1.0/24', disablevpnrules: '1' },
        charon: { threads: '16', plugins: { 'eap-radius': { accounting: '0' } } },
      },
    })
    expect(useIpsecServiceStore().apply.pending).toBe(true)
  })

  it('downloads swanctl.conf under a dated name', async () => {
    api.getJson.mockResolvedValue({ status: 'success', content: 'connections {}\n' })
    const { swanctl } = useIpsecSettingsStore()
    expect(await swanctl.run()).toBe(true)
    expect(api.getJson).toHaveBeenCalledWith('/ipsec/connections/swanctl')
    expect(download.saveText).toHaveBeenCalledWith(
      'connections {}\n',
      expect.stringMatching(/^swanctl\.conf_\d{8}-\d{6}\.txt$/)
    )
  })

  it('reports why the firewall gave no swanctl.conf', async () => {
    api.getJson.mockResolvedValue({ status: 'failed', message: 'no such file' })
    const { swanctl } = useIpsecSettingsStore()
    // As ActionError does: the error is kept while it is on screen.
    swanctl.attach()
    expect(await swanctl.run()).toBe(false)
    expect(download.saveText).not.toHaveBeenCalled()
    expect(swanctl.error).toEqual([
      expect.objectContaining({ key: 'vpn.ipsec_settings.swanctl.errors.download' }),
      expect.objectContaining({ text: 'no such file' }),
    ])
  })
})
