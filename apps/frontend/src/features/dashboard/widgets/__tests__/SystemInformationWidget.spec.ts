import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { getJson } from '@/lib/api'
import { httpError } from '@/tests/apiErrors'
import WidgetFrame from '../../components/WidgetFrame.vue'
import { DEFAULT_TICK_SECONDS } from '../../composables/useWidgetPoll'
import { useDashboardStore } from '../../stores/dashboardStore'
import SystemInformationWidget from '../SystemInformationWidget.vue'
import { mountWidget } from './mountWidget'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))
enableAutoUnmount(afterEach)

const informationPath = '/diagnostics/system/system_information'
const calls = (path: string) => vi.mocked(getJson).mock.calls.filter(([p]) => p === path).length
const tick = () => vi.advanceTimersByTimeAsync(DEFAULT_TICK_SECONDS * 1000)

const pinia = { current: createPinia() }
const open = () => mountWidget(SystemInformationWidget, {}, {}, pinia.current)
let information: () => Promise<unknown>
let minutes: number

beforeEach(() => {
  vi.useFakeTimers()
  pinia.current = createPinia()
  setActivePinia(pinia.current)
  minutes = 0
  information = async () => ({
    name: 'fw.example.org',
    versions: ['OPNsense 26.7.7-amd64'],
    updates: 'Click to check for updates.',
  })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) =>
      path === informationPath
        ? information()
        : { uptime: `${++minutes} minutes`, loadavg: '0.1', datetime: 'now', config: 'then' }
    )
})
afterEach(() => vi.useRealTimers())

it('reads the information once for all visits, and the time on every tick', async () => {
  const first = await open()
  expect(first.text()).toContain('fw.example.org')
  expect(first.text()).toContain('OPNsense 26.7.7-amd64')
  expect(first.text()).toContain('Click to check for updates.')
  expect(first.text()).toContain('1 minutes')
  await tick()
  expect(first.text()).toContain('2 minutes')
  first.unmount()

  const second = await open()
  expect(second.text()).toContain('3 minutes')
  expect(calls(informationPath)).toBe(1)
})

it("reads it again on the dashboard's Refresh, once", async () => {
  await open()
  useDashboardStore().reloads++
  await flushPromises()
  expect(calls(informationPath)).toBe(2)
  await tick()
  expect(calls(informationPath)).toBe(2)
})

it('says why a read failed, and recovers on a later tick', async () => {
  const answer = information
  information = () => Promise.reject(httpError(500))
  const wrapper = await open()
  expect(wrapper.get('[role=alert]').text()).toContain('The firewall reported an error (HTTP 500).')
  expect(useDashboardStore().lastUpdated).toBeNull()

  information = answer
  await tick()
  // Not the alert itself: its closing transition does not end in jsdom.
  expect(wrapper.getComponent(WidgetFrame).props('error')).toBeNull()
  expect(wrapper.text()).toContain('fw.example.org')
  expect(useDashboardStore().lastUpdated).not.toBeNull()
})
