import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { applySlice } from '@/store/slices'
import ApplyButton from '../ApplyButton.vue'
import ReconfigureOrchestrator from '../ReconfigureOrchestrator.vue'

enableAutoUnmount(afterEach)
beforeEach(() => setActivePinia(createPinia()))

async function mountButton(label?: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { render: () => null } }],
  })
  await router.push('/dashboard')
  return mount(
    defineComponent({
      setup: () => () =>
        h(ReconfigureOrchestrator, null, () =>
          h(ApplyButton, { source: 'apply:unbound-dnsbl' }, label ? () => label : undefined)
        ),
    }),
    { global: { plugins: [router] } }
  )
}

describe('ApplyButton', () => {
  it('applies its source, and is busy meanwhile', async () => {
    let finish!: () => void
    const run = vi.fn(() => new Promise((resolve) => (finish = () => resolve({ status: 'ok' }))))
    applySlice({ applied: 'routing.routes.apply.applied', id: 'apply:unbound-dnsbl', run }).mark()
    const wrapper = await mountButton('Update now')
    const button = wrapper.get('button')
    expect(button.text()).toBe('Update now')
    await button.trigger('click')
    expect(run).toHaveBeenCalledOnce()
    expect(button.attributes('disabled')).toBeDefined()
    finish()
    await flushPromises()
    expect(button.attributes('disabled')).toBeUndefined()
  })

  it('says "Apply changes" without a label of its own', async () => {
    const wrapper = await mountButton()
    expect(wrapper.get('button').text()).toBe('Apply changes')
  })
})
