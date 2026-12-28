import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { rendered } from '@/tests/messages'
import { isAtLeast, opnsenseVersion, useFirewallVersionStore } from '../firewallVersion'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
}))
const get = vi.mocked(getJson)

beforeEach(() => {
  setActivePinia(createPinia())
  get.mockReset()
})

describe('firewall version', () => {
  it('reads the OPNsense entry of the system information', () => {
    expect(opnsenseVersion(['FreeBSD 15.1-RELEASE-p6', 'OPNsense 26.7.7_1-amd64'])).toBe('26.7.7')
    expect(opnsenseVersion(['FreeBSD 15.1'])).toBeNull()
  })

  it('compares part by part', () => {
    expect(isAtLeast('26.7.10', '26.7.8')).toBe(true)
    expect(isAtLeast('26.7.7', '26.7.8')).toBe(false)
    expect(isAtLeast('26.7', '26.7.0')).toBe(true)
    expect(isAtLeast('27.1', '26.7.8')).toBe(true)
  })

  it('is unknown until read, and read once', async () => {
    get.mockResolvedValue({ name: 'fw', versions: ['OPNsense 26.7.7-amd64'] })
    const store = useFirewallVersionStore()
    expect(store.atLeast('26.7.8')).toBeNull()
    await Promise.all([store.load(), store.load()])
    expect(get).toHaveBeenCalledOnce()
    expect(store.atLeast('26.7.8')).toBe(false)
    expect(store.atLeast('26.7')).toBe(true)
  })

  it('stays unknown when the firewall does not answer, and tries again', async () => {
    get.mockRejectedValueOnce(new Error('offline'))
    const store = useFirewallVersionStore()
    await store.load()
    expect(store.version).toBeNull()
    expect(store.error).not.toBeNull()
    get.mockResolvedValueOnce({ name: 'fw', versions: ['OPNsense 26.7.8'] })
    await store.load()
    expect(store.version).toBe('26.7.8')
    expect(store.error).toBeNull()
  })

  it('takes an answer that names no version for a failure', async () => {
    get.mockResolvedValueOnce({ name: 'fw', versions: ['FreeBSD 15.1'] })
    const store = useFirewallVersionStore()
    await store.load()
    expect(rendered(store.error)).toBe(
      "Could not read the firewall's version. The firewall sent an unexpected answer."
    )
    get.mockResolvedValueOnce({ name: 'fw', versions: ['OPNsense 26.7.8'] })
    await store.load()
    expect(store.version).toBe('26.7.8')
  })
})
