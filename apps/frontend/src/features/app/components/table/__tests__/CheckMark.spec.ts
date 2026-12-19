import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CheckMark from '../CheckMark.vue'

describe('CheckMark', () => {
  it('shows a check mark only when checked, and Yes/No to screen readers', () => {
    const on = mount(CheckMark, { props: { checked: true } })
    expect(on.find('.v-icon').exists()).toBe(true)
    expect(on.find('.d-sr-only').text()).toBe('Yes')
    const off = mount(CheckMark, { props: { checked: false } })
    expect(off.find('.v-icon').exists()).toBe(false)
    expect(off.find('.d-sr-only').text()).toBe('No')
  })
})
