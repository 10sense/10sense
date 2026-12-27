import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { VBtn } from 'vuetify/components/VBtn'
import BulkSelectionActions from '../BulkSelectionActions.vue'

enableAutoUnmount(afterEach)

const mountBar = (count: number, global = {}) =>
  mount(
    {
      components: { BulkSelectionActions, VBtn },
      props: { count: Number, busy: Boolean, empty: Boolean },
      emits: ['clear'],
      template: `
        <main tabindex="-1">
          <BulkSelectionActions v-if="!empty" :selected-count="count" @clear="$emit('clear')">
            <v-btn text="Remove" :disabled="busy" />
          </BulkSelectionActions>
        </main>`,
    },
    { props: { count }, global, attachTo: document.body }
  )

describe('BulkSelectionActions', () => {
  it('shows the count and the actions only while rows are chosen, and announces the count', async () => {
    const wrapper = mountBar(0)
    expect(wrapper.find('section').exists()).toBe(false)
    const status = wrapper.get('[role="status"]')
    expect(status.text()).toBe('')

    await wrapper.setProps({ count: 2 })
    expect(status.text()).toBe('2 selected')
    const bar = wrapper.get('section')
    expect(bar.attributes('aria-label')).toBe('Actions on the selected rows')
    expect(bar.text()).toContain('2 selected')
    expect(bar.findAll('button').at(-1)!.classes()).toContain('v-btn--stacked')
  })

  it('asks to clear the selection', async () => {
    const wrapper = mountBar(1)
    await wrapper.get('button[aria-label="Clear selection"]').trigger('click')
    expect(wrapper.emitted('clear')).toHaveLength(1)
  })

  it('keeps the focus while an action disables its button, and gives it to the page when the bar goes', async () => {
    const wrapper = mountBar(0)
    await wrapper.setProps({ count: 1 })
    const button = wrapper.findAll('section button').at(-1)!.element as HTMLElement
    button.focus()
    await wrapper.setProps({ busy: true })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('section').element)
    await wrapper.setProps({ busy: false })
    await flushPromises()
    expect(document.activeElement).toBe(button)

    await wrapper.setProps({ count: 0 })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('main').element)
  })

  it('gives the focus to the page when it goes with the whole list', async () => {
    const wrapper = mountBar(0)
    await wrapper.setProps({ count: 1 })
    ;(wrapper.findAll('section button').at(-1)!.element as HTMLElement).focus()
    await wrapper.setProps({ empty: true })
    expect(document.activeElement).toBe(wrapper.get('main').element)
  })

  it('gives up the focus and its buttons as soon as it starts to slide out', async () => {
    const wrapper = mountBar(0, { stubs: { transition: false } })
    await wrapper.setProps({ count: 1 })
    const bar = wrapper.get('section').element
    ;(wrapper.findAll('section button').at(-1)!.element as HTMLElement).focus()
    await wrapper.setProps({ count: 0 })
    expect(bar.isConnected).toBe(true)
    expect(bar.hasAttribute('inert')).toBe(true)
    expect(document.activeElement).toBe(wrapper.get('main').element)
    await vi.waitFor(() => expect(bar.isConnected).toBe(false))
  })

  it('leaves the focus where the user moved it', async () => {
    const wrapper = mountBar(0)
    await wrapper.setProps({ count: 1 })
    const [clear, remove] = wrapper.findAll('section button').map((b) => b.element as HTMLElement)
    remove!.focus()
    clear!.focus()
    await wrapper.setProps({ busy: true })
    await flushPromises()
    expect(document.activeElement).toBe(clear)

    // Also when it leaves the bar while the action runs.
    await wrapper.setProps({ busy: false })
    remove!.focus()
    await wrapper.setProps({ busy: true })
    await flushPromises()
    wrapper.get('main').element.focus()
    await wrapper.setProps({ busy: false })
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('main').element)
  })
})
