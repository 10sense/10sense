import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { VNavigationDrawer } from 'vuetify/components'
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

it('stays open on a click beside it while the ruleset is switched but not saved', async () => {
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
  const persistent = () => !!wrapper.findComponent(VNavigationDrawer).props('persistent')
  const enabled = wrapper.get('#ids-ruleset-enabled')
  expect(persistent()).toBe(false)
  await enabled.setValue(false)
  expect(persistent()).toBe(true)
  await enabled.setValue(true)
  expect(persistent()).toBe(false)
})
