import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { VBtn } from 'vuetify/components/VBtn'
import BulkSelectionActions from '../BulkSelectionActions.vue'

enableAutoUnmount(afterEach)

const mountBar = (selectedCount: number) =>
  mount(
    {
      components: { BulkSelectionActions, VBtn },
      props: ['count'],
      emits: ['clear'],
      template: `
      <main tabindex="-1">
        <BulkSelectionActions :selected-count="count" @clear="$emit('clear')">
          <v-btn text="Remove" />
        </BulkSelectionActions>
      </main>`,
    },
    { props: { count: selectedCount }, attachTo: document.body }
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

  it('asks to clear the selection, and keeps the focus on the page', async () => {
    const wrapper = mountBar(1)
    await wrapper.get('button[aria-label="Clear selection"]').trigger('click')
    expect(wrapper.emitted('clear')).toHaveLength(1)
    expect(document.activeElement).toBe(wrapper.get('main').element)
  })
})
