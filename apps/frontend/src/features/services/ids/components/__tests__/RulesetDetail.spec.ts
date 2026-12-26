import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { hasUnsavedChanges } from '@/tests/unsavedChanges'
import { postJson } from '@/lib/api'
import { servicesPaths } from '../../../paths'
import { useIdsRulesetsStore } from '../../stores/rulesets'
import RulesetDetail from '../RulesetDetail.vue'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), postSearch: vi.fn() }))
enableAutoUnmount(afterEach)

beforeEach(() => {
  document.body.innerHTML = ''
  vi.mocked(postJson)
    .mockReset()
    .mockResolvedValue({
      rows: [
        { filename: 'botcc.rules', description: 'ET botcc', enabled: '1', modified_local: null },
      ],
    })
})

it('has unsaved edits while the ruleset is switched but not saved', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${servicesPaths.idsRulesets}/edit/botcc.rules`)
  const wrapper = mount(RulesetDetail, {
    props: { id: 'botcc.rules' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  // The list arrives after the drawer when that was opened by its URL.
  await useIdsRulesetsStore().list.load()
  await flushPromises()
  const dirty = () => hasUnsavedChanges(wrapper)
  const enabled = wrapper.get('#ids-ruleset-enabled')
  expect(dirty()).toBe(false)
  await enabled.setValue(false)
  expect(dirty()).toBe(true)
  await enabled.setValue(true)
  expect(dirty()).toBe(false)
})

it('says that the rulesets did not load, with Retry, when the drawer opens on a list that failed', async () => {
  vi.mocked(postJson).mockReset().mockRejectedValueOnce(new Error('down'))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(`${servicesPaths.idsRulesets}/edit/botcc.rules`)
  const store = useIdsRulesetsStore()
  await store.list.load()
  const wrapper = mount(RulesetDetail, {
    props: { id: 'botcc.rules' },
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  const alert = wrapper.get('.v-alert')
  expect(alert.text()).not.toBe('')
  expect(wrapper.find('form').exists()).toBe(false)

  vi.mocked(postJson).mockResolvedValue({
    rows: [
      { filename: 'botcc.rules', description: 'ET botcc', enabled: '1', modified_local: null },
    ],
  })
  await alert.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.find('.v-alert').exists()).toBe(false)
  expect(wrapper.find('form').exists()).toBe(true)
})
