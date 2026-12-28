import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import RulesView from '../RulesView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  toSearchParams: vi.fn(() => ({})),
}))
enableAutoUnmount(afterEach)

let metadataFails: boolean

beforeEach(() => {
  setActivePinia(createPinia())
  metadataFails = true
  vi.mocked(postJson)
    .mockReset()
    .mockResolvedValue({
      rows: [{ sid: 2001219, msg: 'ET SCAN SSH', enabled: 1, action: 'alert' }],
      total: 1,
    })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path !== '/ids/settings/list_rule_metadata') return {}
      if (metadataFails) throw httpError(500)
      return { classtype: ['attempted-recon'] }
    })
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(RulesView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

it('says why in place of the rules when their metadata did not load, until a refresh', async () => {
  const wrapper = await open()
  expect(shownErrors(wrapper)).toEqual([
    expect.stringContaining('Could not load the rule filters.'),
  ])
  expect(wrapper.get('table').isVisible()).toBe(false)

  metadataFails = false
  await wrapper.get('button[aria-label="Refresh"]').trigger('click')
  await flushPromises()
  expect(shownErrors(wrapper)).toEqual([])
  expect(wrapper.get('table').isVisible()).toBe(true)
  expect(wrapper.text()).toContain('ET SCAN SSH')
})

it('says first why the rules themselves did not load', async () => {
  vi.mocked(postJson).mockRejectedValue(httpError(500))
  const wrapper = await open()
  expect(shownErrors(wrapper)).toEqual([expect.stringContaining('Could not load the rules.')])
})
