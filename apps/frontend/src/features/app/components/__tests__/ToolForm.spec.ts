import { describe, expect, it } from 'vitest'
import { text } from '@shared/i18n/message'
import { mount } from '@vue/test-utils'
import ToolForm from '../ToolForm.vue'

describe('ToolForm', () => {
  const mountForm = (props: Record<string, unknown> = {}) =>
    mount(ToolForm, {
      props: { submitLabel: 'Start', busyLabel: 'Starting…', ...props },
      slots: { default: '<input aria-label="Host" />' },
    })

  it('shows the fields and a submit button, emitting submit', async () => {
    const wrapper = mountForm()
    expect(wrapper.find('input').exists()).toBe(true)
    expect(wrapper.find('button[type=submit]').text()).toBe('Start')
    // No alert while there is nothing to show.
    expect(wrapper.find('.v-alert').exists()).toBe(false)
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('announces a summary when only field errors exist', () => {
    const wrapper = mountForm({ errors: { hostname: 'Required' } })
    expect(wrapper.find('[role=alert]').text()).toContain('Some fields are not valid')
    expect(
      mountForm({ errors: { a: 'x' }, error: [text('Boom')] })
        .find('.v-alert')
        .text()
    ).toBe('Boom')
  })

  it('disables submit and says why while invalid', () => {
    const wrapper = mountForm({ invalid: true })
    expect(wrapper.find('button[type=submit]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[aria-label^="To run"]').exists()).toBe(true)
  })

  it('shows the busy label and disables the button while busy', () => {
    const button = mountForm({ busy: true }).find('button[type=submit]')
    expect(button.text()).toBe('Starting…')
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('shows the error in a live region', () => {
    const wrapper = mountForm({ error: [text('Nope')] })
    expect(wrapper.find('[role=alert]').text()).toBe('Nope')
  })
})
