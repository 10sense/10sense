import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson } from '@/lib/api'
import { inShell } from '@/tests/reconfigureShell'
import { useUnboundStatisticsStore } from '../../stores/statistics'
import StatisticsView from '../StatisticsView.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))

enableAutoUnmount(afterEach)

const PATH = '/unbound/diagnostics/stats'
const reads = () => vi.mocked(getJson).mock.calls.filter(([path]) => path === PATH).length

async function tick(ms: number) {
  vi.advanceTimersByTime(ms)
  await flushPromises()
}

const thread = {
  num: {
    queries: '1',
    cachehits: '1',
    cachemiss: '1',
    prefetch: '1',
    expired: '1',
    recursivereplies: '1',
    queries_ip_ratelimited: '1',
  },
  recursion: { time: { avg: '1', median: '1' } },
  requestlist: {
    avg: '1',
    max: '1',
    overwritten: '1',
    exceeded: '1',
    current: { all: '1', user: '1' },
  },
  tcpusage: '1',
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === PATH
        ? { status: 'ok', data: { total: thread, time: { now: '1', up: '1', elapsed: '1' } } }
        : { status: 'running' }
    )
})
afterEach(() => vi.useRealTimers())

describe('StatisticsView', () => {
  it('refreshes at once and every ten seconds with the switch on, one load at a time', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
    })
    await router.push('/services/unbound/statistics')
    const wrapper = mount(inShell(StatisticsView), {
      attachTo: document.body,
      global: { plugins: [router] },
    })
    await flushPromises()
    expect(useUnboundStatisticsStore().stats.error).toBeNull()
    await tick(30_000)
    expect(reads()).toBe(1)

    await wrapper.get('#unbound-statistics-auto').setValue(true)
    await flushPromises()
    expect(reads()).toBe(2)

    let answer!: (value: unknown) => void
    vi.mocked(getJson).mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    await tick(10_000)
    expect(reads()).toBe(3)
    await tick(30_000)
    expect(reads()).toBe(3)
    answer({ status: 'failed', data: {} })
    await flushPromises()
    await tick(10_000)
    expect(reads()).toBe(4)
  })
})
