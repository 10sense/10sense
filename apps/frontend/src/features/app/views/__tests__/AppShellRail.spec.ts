import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import NavRail from '../../components/NavRail.vue'
import AppShellLayout from '../AppShellLayout.vue'

async function shell(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(AppShellLayout, {
    global: {
      plugins: [pinia, router, createBootstrap()],
      stubs: { AppTopBar: true, NavRail: true },
    },
  })
  return { wrapper, router }
}

beforeEach(() => sessionStorage.clear())

describe('the navigation rail', () => {
  it.each(['/multiadmin', '/multiadmin/create', '/multiadmin/edit/a'])(
    'is hidden on %s, connected or not',
    async (path) => {
      const { wrapper } = await shell(path)
      expect(wrapper.findComponent(NavRail).exists()).toBe(false)

      sessionStorage.setItem('10sense.instance', 'a')
      expect((await shell(path)).wrapper.findComponent(NavRail).exists()).toBe(false)
    }
  )

  it('shows on other pages, and follows navigation', async () => {
    const { wrapper, router } = await shell('/dashboard')
    expect(wrapper.findComponent(NavRail).exists()).toBe(true)

    await router.push('/multiadmin')
    expect(wrapper.findComponent(NavRail).exists()).toBe(false)
  })
})
