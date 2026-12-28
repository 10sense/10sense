import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import { httpError } from '@/tests/apiErrors'
import { rendered } from '@/tests/messages'
import { isAtLeast, opnsenseVersion, useSystemInformationStore } from '../systemInformation'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
}))
const get = vi.mocked(getJson)

beforeEach(() => {
  setActivePinia(createPinia())
  get.mockReset()
})

describe('system information', () => {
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
    const store = useSystemInformationStore()
    expect(store.atLeast('26.7.8')).toBeNull()
    await Promise.all([store.ensure(), store.ensure()])
    expect(get).toHaveBeenCalledOnce()
    expect(store.atLeast('26.7.8')).toBe(false)
    expect(store.atLeast('26.7')).toBe(true)
  })

  it('stays unknown when the firewall does not answer, and tries again', async () => {
    get.mockRejectedValueOnce(new Error('offline'))
    const store = useSystemInformationStore()
    await store.ensure()
    expect(store.version).toBeNull()
    expect(store.information.error).not.toBeNull()
    get.mockResolvedValueOnce({ name: 'fw', versions: ['OPNsense 26.7.8'] })
    await store.ensure()
    expect(store.version).toBe('26.7.8')
    expect(store.information.error).toBeNull()
  })

  it('takes an answer that names no version for a failure', async () => {
    get.mockResolvedValueOnce({ name: 'fw', versions: ['FreeBSD 15.1'] })
    const store = useSystemInformationStore()
    await store.ensure()
    expect(rendered(store.information.error)).toBe(
      "Could not read the firewall's version. The firewall sent an unexpected answer."
    )
    get.mockResolvedValueOnce({ name: 'fw', versions: ['OPNsense 26.7.8'] })
    await store.ensure()
    expect(store.version).toBe('26.7.8')
  })

  it('keeps its own sentence when the firewall sends a message', async () => {
    get.mockRejectedValueOnce(httpError(500, { errorMessage: 'Unexpected error' }))
    const store = useSystemInformationStore()
    await store.ensure()
    expect(rendered(store.information.error)).toBe(
      "Could not read the firewall's version. The firewall reported an error (HTTP 500)."
    )
  })

  const runs = (version: string) => ({ name: 'fw', versions: [`OPNsense ${version}`] })

  it('reads again on refresh', async () => {
    get.mockResolvedValue(runs('26.7.7'))
    const store = useSystemInformationStore()
    await store.ensure()
    await Promise.all([store.refresh(), store.refresh(), store.ensure()])
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('reads again after a reboot when next asked, and shows the old answer until then', async () => {
    get.mockResolvedValueOnce(runs('26.7.7'))
    const store = useSystemInformationStore()
    await store.ensure()
    bus.emit('instance:up')
    expect(get).toHaveBeenCalledOnce()
    expect(store.version).toBe('26.7.7')

    get.mockResolvedValueOnce(runs('26.7.8'))
    const reading = store.ensure()
    expect(store.version).toBe('26.7.7')
    await reading
    expect(store.atLeast('26.7.8')).toBe(true)
    await store.ensure()
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('reads again what was outdated on its way, for all who wait for it', async () => {
    let answer!: (value: unknown) => void
    get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const store = useSystemInformationStore()
    get.mockResolvedValueOnce(runs('26.7.8'))
    const first = store.ensure()
    store.invalidate()
    const second = store.ensure()
    answer(runs('26.7.7'))
    await Promise.all([first, second])
    expect(get).toHaveBeenCalledTimes(2)
    expect(store.version).toBe('26.7.8')
  })
})
