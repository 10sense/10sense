import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, CanceledError, type InternalAxiosRequestConfig } from 'axios'
import { postJson } from '@/lib/api'
import { bus } from '@/lib/bus'
import ConnectionLostOverlay from '../../components/shell/ConnectionLostOverlay.vue'
import { useConnectionStore } from '../../stores/connectionStore'
import { REBOOT_INTERVAL } from '../../stores/healthStore'
import { useHealthcheck } from '../useHealthcheck'

// The health check, the API client, the stores and the overlay together, on a
// page that sends no request of its own: only the network is fake.

const TIME = '/diagnostics/system/system_time'

const network = vi.hoisted(() => ({ send: vi.fn<(config: unknown) => Promise<unknown>>() }))
// Before lib/api creates its client, which takes the adapter over.
vi.mock('axios', async (importOriginal) => {
  const original = await importOriginal<typeof import('axios')>()
  original.default.defaults.adapter = (config) => network.send(config) as never
  return original
})

let up: boolean
/** Requests get no answer until they are cancelled or time out. */
let hangs: boolean
/** How many of the next requests get no answer although the firewall is up. */
let glitches: number
let visibility: DocumentVisibilityState

function setVisibility(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}

/** What the overlay says, or null without one. */
const overlay = () => document.body.querySelector('[role="alert"]')?.textContent ?? null
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const sent = () => network.send.mock.calls.map(([config]) => (config as { url: string }).url)

const Shell = defineComponent({
  setup() {
    useHealthcheck()
    return () => h(ConnectionLostOverlay)
  },
})

enableAutoUnmount(afterEach)

beforeEach(async () => {
  vi.useFakeTimers()
  // No jitter: the checks after the first come after 1s, 2s, 4s…
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  setActivePinia(createPinia())
  bus.all.clear()
  up = true
  hangs = false
  glitches = 0
  visibility = 'visible'
  network.send.mockReset().mockImplementation(async (sentConfig) => {
    const config = sentConfig as InternalAxiosRequestConfig
    if (hangs) {
      await new Promise((_, reject) => {
        config.signal?.addEventListener?.('abort', () => reject(new CanceledError()))
        setTimeout(
          () => reject(new AxiosError('timeout', AxiosError.ETIMEDOUT, config)),
          config.timeout
        )
      })
    }
    if (!up || glitches-- > 0) {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config)
    }
    const data = { metadata: { system: { status: 'OK', message: '', title: 'System' } } }
    return { status: 200, statusText: '', headers: {}, config, data }
  })
  mount(Shell, { attachTo: document.body, global: { stubs: { transition: false } } })
  await tick(0)
  expect(useConnectionStore().state).toBe('online')
})

afterEach(async () => {
  // The client outlives the test: end its outage.
  up = true
  hangs = false
  await tick(10_000)
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('an outage while the page is idle', () => {
  it('shows once the tab is visible again', async () => {
    setVisibility('hidden')
    await tick(60_000)
    up = false
    await tick(60_000)
    expect(overlay()).toBeNull()

    setVisibility('visible')
    await tick(0)
    expect(overlay()).toContain('Firewall not reachable')
    expect(useConnectionStore().state).toBe('offline')
  })

  it('shows after the next health check while the tab is visible', async () => {
    up = false
    await tick(29_000)
    expect(overlay()).toBeNull()
    await tick(2000)
    expect(overlay()).toContain('Firewall not reachable')
  })

  it.each([
    ['a save', '/kea/ddns/set', undefined],
    ['a slow action', '/kea/service/reconfigure', { timeout: 120_000 }],
  ] as const)(
    'shows at once when %s fails, and holds back the next one',
    async (_, path, options) => {
      up = false
      await expect(postJson(path, {}, undefined, options)).rejects.toBeInstanceOf(AxiosError)
      await tick(0)
      expect(overlay()).toContain('Firewall not reachable')

      network.send.mockClear()
      await expect(postJson('/kea/ddns/set')).rejects.toBeInstanceOf(AxiosError)
      expect(sent()).not.toContain('/kea/ddns/set')
    }
  )

  it('does not show when only a slow action fails', async () => {
    glitches = 1
    await expect(
      postJson('/kea/service/reconfigure', {}, undefined, { timeout: 120_000 })
    ).rejects.toBeInstanceOf(AxiosError)
    await tick(5000)
    expect(overlay()).toBeNull()
  })

  it('goes when the firewall answers again', async () => {
    up = false
    await tick(31_000)
    up = true
    await tick(2000)
    expect(overlay()).toContain('Reconnected')
    expect(useConnectionStore().state).toBe('online')
    await tick(4000)
    expect(useConnectionStore().outage).toBeNull()
    expect(overlay()).toBeNull()
  })

  it('does not show for a health check that fails once', async () => {
    const unreachable = vi.fn()
    bus.on('api:unreachable', unreachable)
    network.send.mockClear()
    glitches = 1
    await tick(30_000)
    // The firewall is not taken for down meanwhile either.
    expect(useConnectionStore().state).toBe('online')
    await tick(5000)
    // The check that failed, the probe that cleared it, and the check sent again.
    expect(sent().filter((url) => url === TIME)).toHaveLength(3)
    expect(unreachable).not.toHaveBeenCalled()
    expect(overlay()).toBeNull()
    expect(useConnectionStore().state).toBe('online')
  })

  it('is told as a restart while a reboot asked for here is pending, until it is over', async () => {
    const instanceUp = vi.fn()
    bus.on('instance:up', instanceUp)
    bus.emit('instance:reboot')
    await tick(5000)
    up = false
    await tick(60_000)
    expect(useConnectionStore().state).toBe('offline')
    expect(overlay()).toContain('Firewall is restarting or shutting down')
    expect(overlay()).not.toContain('Check that it is running')
    expect(instanceUp).not.toHaveBeenCalled()

    up = true
    await tick(10_000)
    expect(instanceUp).toHaveBeenCalledOnce()
    expect(useConnectionStore().state).toBe('online')
    expect(overlay()).toBeNull()
  })

  it('is noticed within two poll timeouts when the firewall goes silent in a reboot', async () => {
    const unreachable = vi.fn()
    bus.on('api:unreachable', unreachable)
    bus.emit('instance:reboot')
    await tick(0)
    hangs = true
    up = false
    // The pause before the next poll, then the poll and the check that follows it.
    await tick(2 * REBOOT_INTERVAL)
    expect(unreachable).not.toHaveBeenCalled()
    // A little more: the timer that starts the check takes a moment too.
    await tick(REBOOT_INTERVAL + 10)
    expect(unreachable).toHaveBeenCalledOnce()
    expect(useConnectionStore().state).toBe('offline')
  })

  it('does not show while a page tells of the reboot itself', async () => {
    const release = useConnectionStore().expectDowntime()
    bus.emit('instance:reboot')
    up = false
    await tick(60_000)
    expect(useConnectionStore()).toMatchObject({ state: 'offline', downtimeExpected: true })
    release()
  })

  it('is noticed by a health check that hangs when the reboot comes', async () => {
    hangs = true
    await tick(30_000)
    bus.emit('instance:reboot')
    await tick(60_000)
    expect(useConnectionStore().state).toBe('offline')
  })
})
