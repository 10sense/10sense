import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { bus } from '@/lib/bus'

// The store on the real API client, with only the client's transport replaced.
const transport = vi.fn<(config: InternalAxiosRequestConfig) => unknown>()

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  setActivePinia(createPinia())
  axios.defaults.adapter = async (config) => {
    const data = transport(config)
    if (!data) throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
    return { status: 200, data, headers: {}, config, statusText: '' }
  }
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it('has no error while the firewall does not answer, and measures the hosts once it does', async () => {
  const unreachable = vi.fn()
  bus.on('api:unreachable', unreachable)
  // Imported here: axios.create() copies the defaults.
  const { useTrafficStore } = await import('../traffic')
  const store = useTrafficStore()

  const rates = store.pollRates()
  const hosts = store.pollHosts(['lan'])
  await vi.advanceTimersByTimeAsync(500)
  expect(unreachable).toHaveBeenCalledOnce()
  expect(store.error).toBeNull()
  expect(store.hostsError).toBeNull()

  transport.mockImplementation(({ url }) =>
    url === '/diagnostics/traffic/interface'
      ? { time: 1, interfaces: {} }
      : { lan: { status: 'ok', records: [] } }
  )
  await vi.advanceTimersByTimeAsync(1000)
  await Promise.all([rates, hosts])
  expect(store).toMatchObject({ isLoaded: true, hostsLoaded: true, error: null, hostsError: null })
  bus.off('api:unreachable', unreachable)
})
