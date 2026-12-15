import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { text } from '@shared/i18n/message'
import { actionSlice } from '@/store/slices'
import RecordRemoval from '../record/RecordRemoval.vue'

enableAutoUnmount(afterEach)

const action = actionSlice<[]>({ failed: text('Could not remove.'), run: async () => {} })
const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }],
})
const props = { id: 'x-danger', action, title: 'Remove "a"?', message: 'Gone.', label: 'Remove it' }

const mountRemoval = (extra: Record<string, unknown> = {}, slots = {}) =>
  mount(RecordRemoval, {
    props: { ...props, ...extra },
    slots,
    global: { plugins: [router, createBootstrap()] },
  })

describe('RecordRemoval', () => {
  it('has a danger zone with a button that asks first', () => {
    const wrapper = mountRemoval()
    expect(wrapper.get('h2').text()).toBe('Danger zone')
    expect(wrapper.get('button').text()).toBe('Remove it')
    expect(wrapper.get('button').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('p').exists()).toBe(false)
  })

  it('disables the button of a record that cannot be removed, and says why', () => {
    const wrapper = mountRemoval({ disabled: true }, { default: 'Defined by the system.' })
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    expect(wrapper.get('p').text()).toBe('Defined by the system.')
  })
})
