import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import CreateLink from '../CreateLink.vue'

async function plugins() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  return [router]
}

describe('CreateLink', () => {
  it('links to the target with the slot as label', async () => {
    const wrapper = mount(CreateLink, {
      props: { to: '/routing/gateways/create' },
      slots: { default: 'Create new gateway' },
      global: { plugins: await plugins() },
    })
    const a = wrapper.find('a')
    expect(a.attributes('href')).toBe('/routing/gateways/create')
    expect(a.text()).toBe('Create new gateway')
    expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true')
  })
})
