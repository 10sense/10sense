import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import PageActions from '../PageActions.vue'

enableAutoUnmount(afterEach)

describe('PageActions', () => {
  it('holds its buttons', () => {
    const wrapper = mount(PageActions, { slots: { default: '<button>Refresh</button>' } })
    expect(wrapper.find('button').text()).toBe('Refresh')
  })
})
