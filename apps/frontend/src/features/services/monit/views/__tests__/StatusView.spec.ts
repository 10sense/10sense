import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { text, type Message } from '@shared/i18n/message'
import { shownErrors } from '@/tests/shownErrors'
import StatusView from '../StatusView.vue'

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ params: {} }),
  useRouter: () => ({ push: vi.fn() }),
}))

// The stores are mocked: this tests when the page asks Monit again.
const stores = vi.hoisted(() => ({ status: null as unknown, service: null as unknown }))
vi.mock('../../stores/status', () => ({ useMonitStatusStore: () => stores.status }))
vi.mock('../../stores/service', () => ({ useMonitServiceStore: () => stores.service }))
vi.mock('../../stores/settings', () => ({ useMonitSettingsStore: () => ({ enabled: true }) }))

function makeStores() {
  const status = reactive({
    report: {
      data: null as { running: boolean; services: unknown[] } | null,
      loading: false,
      error: null as Message[] | null,
      load: vi.fn(),
      loadQuietly: vi.fn(),
    },
    rows: [],
    empty: null as boolean | null,
  })
  const service = reactive({
    status: { data: 'running' as string | null, load: vi.fn(), ensureLoaded: vi.fn() },
  })
  return { status, service }
}

let made: ReturnType<typeof makeStores>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  made = makeStores()
  Object.assign(stores, made)
})
afterEach(() => vi.useRealTimers())

const mountView = async () => {
  const wrapper = mount(StatusView, { global: { stubs: { MonitGate: true } } })
  await flushPromises()
  return wrapper
}

describe('Monit StatusView', () => {
  it('asks Monit again, quietly, every 10 s while it runs but does not answer yet', async () => {
    const { report } = made.status
    const wrapper = await mountView()
    expect(report.load).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(30_000)
    await flushPromises()
    expect(report.loadQuietly).not.toHaveBeenCalled()

    // The service runs, its status socket is not open yet.
    report.data = { running: false, services: [] }
    await flushPromises()
    expect(wrapper.text()).toContain('Monit is starting')
    expect(report.loadQuietly).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(10_000)
    await flushPromises()
    expect(report.loadQuietly).toHaveBeenCalledTimes(2)

    // It answers: no more.
    report.data = { running: true, services: [] }
    await flushPromises()
    vi.advanceTimersByTime(30_000)
    await flushPromises()
    expect(report.loadQuietly).toHaveBeenCalledTimes(2)
    expect(report.load).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it.each([
    ['running', 'Monit is starting'],
    ['stopped', 'Monit is not running'],
  ])('says why a reload failed, not what was known before (%s)', async (service, known) => {
    made.service.status.data = service
    made.status.report.data = { running: false, services: [] }
    const wrapper = await mountView()
    expect(wrapper.text()).toContain(known)
    made.status.report.error = [text('Could not load the status.')]
    await flushPromises()
    expect(shownErrors(wrapper)).toEqual(['Could not load the status.'])
    expect(wrapper.text()).not.toContain(known)
    wrapper.unmount()
  })

  it('does not ask again when Monit is stopped', async () => {
    made.service.status.data = 'stopped'
    made.status.report.data = { running: false, services: [] }
    const wrapper = await mountView()
    vi.advanceTimersByTime(30_000)
    await flushPromises()
    expect(made.status.report.loadQuietly).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Monit is not running')
    wrapper.unmount()
  })
})
