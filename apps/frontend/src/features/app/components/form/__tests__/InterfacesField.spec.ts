import { afterEach, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import InterfacesField from '../InterfacesField.vue'

enableAutoUnmount(afterEach)

it('is invalid only with a message', async () => {
  const wrapper = mount(InterfacesField, {
    props: {
      id: 'members',
      label: 'Members',
      options: [{ value: 'lan', label: 'LAN' }],
      modelValue: [],
    },
  })
  const input = wrapper.get('#members')
  expect(input.element.tagName).toBe('INPUT')
  expect(input.attributes('aria-invalid')).toBeUndefined()
  await wrapper.setProps({ error: 'Choose a member.' })
  expect(input.attributes('aria-invalid')).toBe('true')
})
