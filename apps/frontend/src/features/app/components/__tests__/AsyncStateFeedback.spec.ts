import { describe, expect, it } from 'vitest'
import { Fragment, h } from 'vue'
import { mount } from '@vue/test-utils'
import AsyncStateFeedback from '../AsyncStateFeedback.vue'

type Props = { loading: boolean; hasData: boolean; busy?: boolean; failed?: boolean }

const mountWith = (props: Props, empty = true) =>
  mount(AsyncStateFeedback, {
    props,
    slots: {
      default: '<section class="content"><input /></section>',
      ...(empty ? { empty: '<p class="empty">Nothing</p>' } : {}),
    },
  })

describe('AsyncStateFeedback', () => {
  it('shows a placeholder until the first data', () => {
    const wrapper = mountWith({ loading: true, hasData: false })
    expect(wrapper.find('.content').exists()).toBe(false)
    expect(wrapper.find('.placeholder-card[aria-hidden="true"]').exists()).toBe(true)
  })

  it('fades the content in place while it reloads or is busy, without rebuilding it', async () => {
    const wrapper = mountWith({ loading: false, hasData: true })
    const content = wrapper.get('.content').element
    // No element of its own: the content is faded.
    const region = () => wrapper.get('.content').element
    expect(region().classList.contains('reloading')).toBe(false)

    await wrapper.setProps({ loading: true })
    expect(region().classList.contains('reloading')).toBe(true)
    expect(region().hasAttribute('inert')).toBe(true)
    expect(region().getAttribute('aria-busy')).toBe('true')

    await wrapper.setProps({ loading: false, busy: true })
    expect(region().classList.contains('reloading')).toBe(true)

    await wrapper.setProps({ busy: false })
    expect(region().classList.contains('reloading')).toBe(false)
    expect(region().hasAttribute('inert')).toBe(false)
    expect(region().hasAttribute('aria-busy')).toBe(false)
    expect(wrapper.get('.content').element).toBe(content)
  })

  it('fades each root of the content, through fragments', async () => {
    const wrapper = mount(AsyncStateFeedback, {
      props: { loading: true, hasData: true },
      slots: { default: () => [h(Fragment, [h('p', { class: 'a' }), h('p', { class: 'b' })])] },
    })
    expect(wrapper.findAll('.reloading').map((p) => p.classes()[0])).toEqual(['a', 'b'])
  })

  it('shows nothing for a load that failed, with or without content from before', () => {
    const failed = mountWith({ loading: false, hasData: false, failed: true })
    expect(failed.find('.content, .empty, .placeholder-card').exists()).toBe(false)
    const retrying = mountWith({ loading: true, hasData: false, failed: true })
    expect(retrying.find('.content, .empty, .placeholder-card').exists()).toBe(false)
    const stale = mountWith({ loading: false, hasData: true, failed: true })
    expect(stale.find('.content').exists()).toBe(false)
  })

  it('shows the empty slot when loaded without data, else the content', () => {
    expect(mountWith({ loading: false, hasData: false }).find('.empty').exists()).toBe(true)
    expect(mountWith({ loading: false, hasData: false }, false).find('.content').exists()).toBe(
      true
    )
  })
})
