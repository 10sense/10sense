import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import TextField from '../TextField.vue'

const mountField = (props: Partial<InstanceType<typeof TextField>['$props']> = {}) =>
  mount(TextField, {
    props: { id: 'user-password', label: 'Password', modelValue: 'secret', ...props },
    global: { plugins: [createBootstrap()] },
  })

describe('TextField', () => {
  it('is a text field that the browser does not fill in, unless told otherwise', async () => {
    const field = mountField()
    const input = field.find('input')
    expect(input.attributes('type')).toBe('text')
    expect(input.attributes('autocomplete')).toBe('off')
    await field.setProps({ autocomplete: 'email' })
    expect(input.attributes('autocomplete')).toBe('email')
  })

  it('hides a password, and keeps the browser from filling in a saved one', async () => {
    const field = mountField({ type: 'password' })
    const input = field.find('input')
    expect(input.attributes('type')).toBe('password')
    // Browsers ignore "off" for passwords.
    expect(input.attributes('autocomplete')).toBe('new-password')
    expect(field.attributes('type')).toBeUndefined()
    await field.setProps({ autocomplete: 'current-password' })
    expect(input.attributes('autocomplete')).toBe('current-password')
  })
})
