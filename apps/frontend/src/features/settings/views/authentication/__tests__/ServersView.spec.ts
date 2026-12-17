import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ServersView from '../ServersView.vue'
import ServersActions from '../../../components/authentication/ServersActions.vue'

enableAutoUnmount(afterEach)

const path = '/settings/authentication/servers'

/** The tab with its buttons, which its page's frame shows next to the tabs. */
const Tab = defineComponent({ render: () => [h(ServersActions), h(ServersView)] })

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const wrapper = mount(Tab, {
    global: { plugins: [createPinia(), router] },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('ServersView', () => {
  it('shows a table with its columns and no rows', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('caption').text()).toBe('Authentication servers')
    expect(wrapper.findAll('thead th').map((th) => [th.text(), th.attributes('scope')])).toEqual([
      ['Server name', 'col'],
      ['Type', 'col'],
      ['Host', 'col'],
    ])
    expect(wrapper.findAll('tbody tr')).toHaveLength(0)
  })

  it('says that there is no API, not that there are no servers', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.get('[role=note].v-alert').text()).toContain(
      'OPNsense has no API for this page yet'
    )
    expect(wrapper.text()).toContain(
      'The authentication servers of this firewall cannot be listed.'
    )
    expect(wrapper.text()).not.toMatch(/no (authentication )?servers/i)
  })

  it('opens the create drawer from "Add server"', async () => {
    const { wrapper, router } = await mountView()
    const add = wrapper.findAll('a').find((a) => a.text() === 'Add server')!
    expect(add.attributes('href')).toBe(`${path}/create`)
    await add.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(`${path}/create`)
  })

  it('has no buttons: no Save, no Apply, no Retry', async () => {
    const { wrapper } = await mountView()
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual([])
  })

  it('sends no request', async () => {
    // axios sends through XMLHttpRequest here.
    const send = vi.spyOn(XMLHttpRequest.prototype, 'send')
    const fetch = vi.spyOn(globalThis, 'fetch')
    onTestFinished(() => void vi.restoreAllMocks())
    await mountView()
    expect(send).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })
})
