import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import PanelTabs from '../PanelTabs.vue'

const tabs = [
  { label: 'Gateways', to: '/routing/gateways' },
  { label: 'Log', to: '/routing/gateways/log' },
]

async function mountAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(PanelTabs, {
    props: { label: 'Views', tabs },
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const current = (wrapper: Awaited<ReturnType<typeof mountAt>>) =>
  wrapper.findAll('a[aria-current="page"]').map((a) => a.text())

describe('PanelTabs', () => {
  it('marks the tab of a record under it', async () => {
    expect(current(await mountAt('/routing/gateways/edit/abc'))).toEqual(['Gateways'])
  })

  it('marks only the tab nested under another', async () => {
    expect(current(await mountAt('/routing/gateways/log'))).toEqual(['Log'])
  })
})
