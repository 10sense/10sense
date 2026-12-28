import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import AlertsView from '../AlertsView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  toSearchParams: vi.fn(() => ({})),
}))
enableAutoUnmount(afterEach)

let logsFail: boolean

beforeEach(() => {
  setActivePinia(createPinia())
  logsFail = true
  vi.mocked(postJson)
    .mockReset()
    .mockResolvedValue({
      rows: [
        {
          filepos: 12,
          timestamp: '2026-12-11T09:14:02.123456+0100',
          alert: 'ET SCAN SSH',
          alert_sid: 2001219,
          alert_action: 'allowed',
        },
      ],
      total: 1,
    })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path !== '/ids/service/get_alert_logs') return {}
      if (logsFail) throw httpError(500)
      return [
        { filename: 'eve.json', modified: '2026/12/11 9:14', sequence: null },
        { filename: 'eve.json.0', modified: '2026/12/10 9:14', sequence: 0 },
      ]
    })
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(AlertsView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

it('says why in place of the log select when the logs did not load, until a refresh', async () => {
  const wrapper = await open()
  expect(shownErrors(wrapper)).toEqual([expect.stringContaining('Could not load the alert logs.')])

  logsFail = false
  await wrapper.get('button[aria-label="Refresh"]').trigger('click')
  await flushPromises()
  expect(shownErrors(wrapper)).toEqual([])
  expect(wrapper.get('#ids-alerts-log').isVisible()).toBe(true)

  // Also in place of what an earlier load left.
  logsFail = true
  await wrapper.get('button[aria-label="Refresh"]').trigger('click')
  await flushPromises()
  expect(shownErrors(wrapper)).toHaveLength(1)
  expect(wrapper.get('#ids-alerts-log').isVisible()).toBe(false)
})
