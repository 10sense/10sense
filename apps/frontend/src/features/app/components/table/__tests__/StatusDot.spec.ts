import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { text } from '@shared/i18n/message'
import StatusDot from '../StatusDot.vue'

describe('StatusDot', () => {
  it('reads the status, then a separator, for screen readers', () => {
    const wrapper = mount(StatusDot, {
      props: { status: { severity: 'success', label: text('Online') } },
    })
    expect(wrapper.find('.d-sr-only').element.textContent).toBe('Online: ')
  })
})
