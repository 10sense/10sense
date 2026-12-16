import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createBootstrap } from 'bootstrap-vue-next'
import ConfirmingButton from '../ConfirmingButton.vue'

enableAutoUnmount(afterEach)

const confirmation = {
  title: 'Reset all?',
  message: 'This erases the logs.',
  confirmLabel: 'Reset',
}

const mountButton = (props: Record<string, unknown> = {}) =>
  mount(ConfirmingButton, {
    props,
    slots: { default: 'Reset log files' },
    attachTo: document.body,
    global: { plugins: [createBootstrap()] },
  })

const bodyButton = (label: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)

describe('ConfirmingButton', () => {
  it('confirms at once without a title', async () => {
    const wrapper = mountButton()
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
  })

  it('confirms nothing until the user proceeds', async () => {
    const wrapper = mountButton(confirmation)
    await wrapper.find('button').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('button').attributes('aria-expanded')).toBe('true'))
    expect(document.body.textContent).toContain('This erases the logs.')
    expect(wrapper.emitted('confirm')).toBeUndefined()
    bodyButton('Reset')!.click()
    await flushPromises()
    expect(wrapper.emitted('confirm')).toHaveLength(1)
  })

  it.each([{ loading: true }, { disabled: true }])('is disabled while %o', (state) => {
    const wrapper = mountButton(state)
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
  })

  it('says that it is loading', () => {
    const wrapper = mountButton({ loading: true })
    expect(wrapper.find('button').attributes('aria-busy')).toBe('true')
    expect(wrapper.find('button [role=progressbar]').exists()).toBe(true)
  })

  it('passes the variant and the class to the button', () => {
    const wrapper = mount(ConfirmingButton, {
      props: confirmation,
      attrs: { class: 'text-error', variant: 'text' },
      slots: { default: 'Reset' },
      global: { plugins: [createBootstrap()] },
    })
    expect(wrapper.find('button').classes()).toEqual(
      expect.arrayContaining(['v-btn--variant-text', 'text-error'])
    )
  })
})
