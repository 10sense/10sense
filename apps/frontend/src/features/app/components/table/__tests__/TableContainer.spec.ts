import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TableContainer from '../TableContainer.vue'

const mountContainer = (empty: boolean) =>
  mount(TableContainer, {
    props: { empty },
    slots: {
      default: '<table id="table" />',
      empty: 'There are no things yet.',
      add: '<a id="add">Add thing</a>',
    },
  })

describe('TableContainer', () => {
  it('shows the table and the Add button while there are entries', () => {
    const wrapper = mountContainer(false)
    expect(wrapper.find('#table').exists()).toBe(true)
    expect(wrapper.find('#add').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('There are no things yet.')
  })

  it('shows the empty sentence and the Add button instead of the table without entries', () => {
    const wrapper = mountContainer(true)
    expect(wrapper.find('#table').exists()).toBe(false)
    expect(wrapper.text()).toContain('There are no things yet.')
    expect(wrapper.find('#add').exists()).toBe(true)
  })
})
