import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { text } from '@shared/i18n/message'
import LoadErrorNotice from '../LoadErrorNotice.vue'

enableAutoUnmount(afterEach)

const error = [text('Could not load the routes.'), text('The firewall reported an error.')]

describe('LoadErrorNotice', () => {
  it('says why, without a Retry', () => {
    const wrapper = mount(LoadErrorNotice, { props: { error } })
    expect(wrapper.get('.v-alert[role=alert]').text()).toBe(
      'Could not load the routes. The firewall reported an error.'
    )
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('takes the place of its content while there is an error, and keeps what is in it', async () => {
    const wrapper = mount(LoadErrorNotice, {
      props: { error: null },
      slots: { default: '<input id="search" />' },
      attachTo: document.body,
    })
    const input = wrapper.get<HTMLInputElement>('#search')
    await input.setValue('wan')
    expect(wrapper.find('.v-alert').exists()).toBe(false)

    await wrapper.setProps({ error })
    expect(wrapper.find('.v-alert').exists()).toBe(true)
    expect(input.isVisible()).toBe(false)

    await wrapper.setProps({ error: null })
    expect(wrapper.find('.v-alert').exists()).toBe(false)
    expect(input.isVisible()).toBe(true)
    expect(input.element.value).toBe('wan')
  })

  it('takes the focus only from the content that goes', async () => {
    document.body.innerHTML = '<input id="outside" />'
    const wrapper = mount(LoadErrorNotice, {
      props: { error: null },
      slots: { default: '<input id="inside" />' },
      attachTo: document.body,
    })
    const outside = document.getElementById('outside')!
    outside.focus()
    await wrapper.setProps({ error })
    await flushPromises()
    expect(document.activeElement).toBe(outside)

    await wrapper.setProps({ error: null })
    wrapper.get<HTMLElement>('#inside').element.focus()
    await wrapper.setProps({ error })
    await flushPromises()
    expect(document.activeElement?.textContent).toContain('Could not load the routes.')
  })
})
