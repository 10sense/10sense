import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { recordToasts } from '@/tests/toasts'
import LoadError from '../LoadError.vue'

enableAutoUnmount(afterEach)
afterEach(() => bus.emit('api:restored'))

const error = [text('Could not load the things.')]

describe('LoadError', () => {
  it('says why in place, without a toast, and loads again on Retry', async () => {
    const { errors } = recordToasts()
    const retry = vi.fn()
    const wrapper = mount(LoadError, { props: { error, retry } })
    await flushPromises()
    expect(wrapper.get('[role=alert]').text()).toContain('Could not load the things.')
    expect(errors()).toEqual([])
    await wrapper.get('button').trigger('click')
    expect(retry).toHaveBeenCalledOnce()
  })

  it('shows nothing without an error, and no Retry without a way to load again', async () => {
    expect(
      mount(LoadError, { props: { error: null } })
        .find('.v-alert')
        .exists()
    ).toBe(false)
    const wrapper = mount(LoadError, { props: { error } })
    await flushPromises()
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('leaves an outage to the app shell, and loads again when the firewall answers', async () => {
    const retry = vi.fn()
    const wrapper = mount(LoadError, { props: { error, retry } })
    bus.emit('api:unreachable', { cause: 'unreachable' })
    await flushPromises()
    expect(wrapper.find('.v-alert').exists()).toBe(false)
    bus.emit('api:restored')
    await flushPromises()
    expect(retry).toHaveBeenCalledOnce()
    expect(wrapper.find('.v-alert').exists()).toBe(true)
  })

  it('keeps the focus when the error goes on Retry', async () => {
    const wrapper = mount(LoadError, { props: { error }, attachTo: document.body })
    await wrapper.setProps({ retry: () => wrapper.setProps({ error: null }) })
    const button = wrapper.get('button')
    button.element.focus()
    await button.trigger('click')
    await flushPromises()
    expect(wrapper.find('.v-alert').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.element)
  })
})
