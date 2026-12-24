import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  RECONFIGURE_TIMEOUT: 120_000,
}))
vi.mock('@/lib/api', () => api)

import { useKeaDdnsSettingsStore } from '../settings'

const answer = {
  ddns: {
    general: { enabled: '1', manual_config: '0', server_ip: '127.0.0.1', server_port: '53001' },
  },
}

describe('Kea DDNS settings store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    sessionStorage.clear()
    vi.resetAllMocks()
  })

  it('reads the settings', async () => {
    api.getJson.mockResolvedValue(answer)
    const { form } = useKeaDdnsSettingsStore()
    await form.load()
    expect(api.getJson).toHaveBeenCalledWith('/kea/ddns/get')
    expect(form.saved).toEqual({
      'general.enabled': true,
      'general.manual_config': false,
      'general.server_ip': '127.0.0.1',
      'general.server_port': '53001',
    })
  })

  it('saves under the ddns node, then reconfigures Kea', async () => {
    api.getJson.mockResolvedValue(answer)
    api.postJson.mockImplementation(async (path: string) =>
      path === '/kea/ddns/set' ? { result: 'saved' } : { status: 'ok' }
    )
    const { form } = useKeaDdnsSettingsStore()
    await form.load()
    form.form!['general.server_port'] = '53002'
    await form.save()
    expect(api.postJson).toHaveBeenCalledWith('/kea/ddns/set', {
      ddns: {
        general: {
          enabled: '1',
          manual_config: '0',
          server_ip: '127.0.0.1',
          server_port: '53002',
        },
      },
    })
    expect(api.postJson).toHaveBeenCalledWith('/kea/service/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
  })
})
