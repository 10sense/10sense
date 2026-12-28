import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getJson, postJson } from '@/lib/api'
import { shownErrors } from '@/tests/shownErrors'
import { httpError } from '@/tests/apiErrors'
import RulesetsView from '../RulesetsView.vue'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  toSearchParams: vi.fn(() => ({})),
}))
enableAutoUnmount(afterEach)

let propertiesFail: boolean

beforeEach(() => {
  setActivePinia(createPinia())
  propertiesFail = true
  vi.mocked(postJson)
    .mockReset()
    .mockResolvedValue({
      rows: [{ description: 'ET open', filename: 'et.rules', modified_local: null, enabled: '1' }],
    })
  vi.mocked(getJson)
    .mockReset()
    .mockImplementation(async (path) => {
      if (path !== '/ids/settings/get_rulesetproperties') return {}
      if (propertiesFail) throw httpError(500)
      return { properties: { 'abuse_ch.token': 'abc' } }
    })
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  const wrapper = mount(RulesetsView, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

it('says why in place of the ruleset settings when they did not load, until a refresh', async () => {
  const wrapper = await open()
  expect(wrapper.text()).toContain('Ruleset settings')
  expect(shownErrors(wrapper)).toEqual([
    expect.stringContaining('Could not load the ruleset settings.'),
  ])

  propertiesFail = false
  await wrapper.get('button[aria-label="Refresh"]').trigger('click')
  await flushPromises()
  expect(shownErrors(wrapper)).toEqual([])
  const token = wrapper.get<HTMLInputElement>('#ids-ruleset-property-abuse_ch-token')
  expect(token.element.value).toBe('abc')

  // A refresh does not take what is typed and not saved.
  await token.setValue('def')
  await wrapper.get('button[aria-label="Refresh"]').trigger('click')
  await flushPromises()
  expect(token.element.value).toBe('def')
})
