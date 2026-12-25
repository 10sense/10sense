import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { recheck } from '@/lib/api'
import { bus } from '@/lib/bus'
import { reloadTo } from '@/lib/reload'
import { useInstanceStore } from '@/store/instanceStore'
import { useConnectionStore } from '../../../stores/connectionStore'
import { useHealthStore } from '../../../stores/healthStore'
import ConnectionLostOverlay from '../ConnectionLostOverlay.vue'

// The health check that `api:restored` starts finds the firewall up.
vi.mock('@/lib/api', () => ({
  recheck: vi.fn(),
  getJson: vi.fn().mockResolvedValue({ metadata: { system: {} } }),
}))

// Fixed at build time: a test sets the build it is about.
const mode = vi.hoisted(() => ({ multiMode: false, pluginMode: false }))
vi.mock('@/lib/mode', () => mode)
vi.mock('@/lib/reload', () => ({ reloadTo: vi.fn() }))

enableAutoUnmount(afterEach)

beforeEach(() => {
  mode.multiMode = false
  vi.mocked(reloadTo).mockClear()
  vi.useFakeTimers({ now: 1_000_000 })
  setActivePinia(createPinia())
  bus.all.clear()
  vi.mocked(recheck).mockClear()
})
afterEach(() => vi.useRealTimers())

describe('connectionStore', () => {
  it('follows the outage that the API client reports', async () => {
    const connection = useConnectionStore()
    expect(connection.state).toBe('unknown')
    useHealthStore().isReachable = true
    expect(connection.state).toBe('online')

    bus.emit('api:unreachable', { cause: 'timeout' })
    expect(connection.outage).toEqual({ cause: 'timeout', attempt: 0, nextAt: null })
    expect(connection.state).toBe('offline')

    bus.emit('api:retrying', { attempt: 2, nextAt: 1_004_000 })
    expect(connection.outage).toEqual({ cause: 'timeout', attempt: 2, nextAt: 1_004_000 })

    bus.emit('api:restored')
    expect(connection.outage).toBeNull()
    expect(connection.state).toBe('online')
  })

  it('expects downtime while anyone holds it, and checks at once when the last lets go', () => {
    const connection = useConnectionStore()
    const first = connection.expectDowntime()
    const second = connection.expectDowntime()
    expect(connection.downtimeExpected).toBe(true)

    bus.emit('api:unreachable', { cause: 'offline' })
    first()
    first()
    expect(connection.downtimeExpected).toBe(true)
    expect(recheck).not.toHaveBeenCalled()

    second()
    expect(connection.downtimeExpected).toBe(false)
    expect(recheck).toHaveBeenCalledOnce()
  })

  it('does not check when the firewall already answers', () => {
    const connection = useConnectionStore()
    connection.expectDowntime()()
    expect(connection.downtimeExpected).toBe(false)
    expect(recheck).not.toHaveBeenCalled()
  })
})

describe('ConnectionLostOverlay', () => {
  function render() {
    useConnectionStore()
    mount(ConnectionLostOverlay, {
      attachTo: document.body,
      global: { stubs: { transition: false } },
    })
    // The dialog renders in Vuetify's overlay container, outside the component.
    return {
      alert: () => document.body.querySelector<HTMLElement>('[role="alert"]'),
      dialog: () => document.body.querySelector<HTMLElement>('[role="dialog"]'),
      spinner: () => document.body.querySelector<HTMLElement>('.v-card-text .v-progress-linear'),
      button: () => document.body.querySelector<HTMLElement>('.v-card-actions button'),
    }
  }
  /** The progress bar is lit (and named) while a check runs. */
  const lit = (spinner: HTMLElement | null) =>
    !!spinner?.querySelector('.bg-primary') && !spinner.hasAttribute('aria-hidden')

  it('shows nothing while the firewall answers', () => {
    const shown = render()
    expect(shown.alert()).toBeNull()
  })

  it('says why, with a progress bar that is lit only while a check runs', async () => {
    const shown = render()
    bus.emit('api:unreachable', { cause: 'unreachable' })
    bus.emit('api:retrying', { attempt: 1, nextAt: 1_004_000 })
    await flushPromises()

    expect(shown.dialog()?.getAttribute('aria-modal')).toBe('true')
    expect(shown.alert()?.textContent).toContain('Firewall not reachable')
    expect(shown.alert()?.textContent).toContain('The firewall does not answer.')
    expect(shown.dialog()?.querySelector('button')).toBeNull()
    expect(lit(shown.spinner())).toBe(false)

    bus.emit('api:retrying', { attempt: 2, nextAt: null })
    await flushPromises()
    expect(lit(shown.spinner())).toBe(true)
    expect(shown.spinner()?.getAttribute('aria-label')).toBe('Testing connection…')
  })

  it('keeps the progress bar lit for at least a second', async () => {
    const shown = render()
    bus.emit('api:unreachable', { cause: 'gateway' })
    bus.emit('api:retrying', { attempt: 1, nextAt: null })
    await flushPromises()
    bus.emit('api:retrying', { attempt: 2, nextAt: 1_004_000 })
    await vi.advanceTimersByTimeAsync(500)
    expect(lit(shown.spinner())).toBe(true)
    await vi.advanceTimersByTimeAsync(500)
    expect(lit(shown.spinner())).toBe(false)
  })

  it('has no way out of a single firewall that does not answer', async () => {
    const shown = render()
    bus.emit('api:unreachable', { cause: 'gateway' })
    await flushPromises()
    expect(shown.alert()).not.toBeNull()
    expect(shown.button()).toBeNull()
  })

  it('leads to the other firewalls in multi-admin, with none selected', async () => {
    mode.multiMode = true
    const instances = useInstanceStore()
    instances.currentId = 'dead'
    const shown = render()
    bus.emit('api:unreachable', { cause: 'gateway' })
    await flushPromises()

    expect(shown.button()?.textContent).toContain('Choose another firewall')
    shown.button()!.click()
    expect(instances.currentId).toBeNull()
    expect(reloadTo).toHaveBeenCalledWith('/multiadmin')
  })

  it.each(['offline', 'unreachable'] as const)(
    'has no way out in multi-admin when the list of firewalls would not load either: %s',
    async (cause) => {
      mode.multiMode = true
      const shown = render()
      bus.emit('api:unreachable', { cause })
      await flushPromises()
      expect(shown.button()).toBeNull()
    }
  )

  it('says it is reconnected for 3 seconds once the firewall answers, then goes', async () => {
    const shown = render()
    bus.emit('api:unreachable', { cause: 'offline' })
    await flushPromises()
    expect(shown.alert()?.textContent).toContain('This device cannot reach the firewall right now.')

    bus.emit('api:restored')
    await flushPromises()
    expect(shown.alert()?.textContent).toContain('Reconnected')
    expect(shown.spinner()).toBeNull()

    await vi.advanceTimersByTimeAsync(2900)
    expect(shown.alert()).not.toBeNull()
    await vi.advanceTimersByTimeAsync(1000)
    expect(shown.alert()).toBeNull()

    // The next outage starts from "Firewall not reachable" again.
    bus.emit('api:unreachable', { cause: 'timeout' })
    await flushPromises()
    expect(shown.alert()?.textContent).toContain('Firewall not reachable')
  })
})
