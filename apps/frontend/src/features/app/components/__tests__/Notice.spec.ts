import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Notice from '../Notice.vue'

const mountNotice = (
  props: InstanceType<typeof Notice>['$props'] = {},
  slots: Record<string, string> = {}
) =>
  mount(Notice, { props, slots: { default: 'The active snapshot cannot be removed.', ...slots } })

describe('Notice', () => {
  it('is neither a live region nor a tab stop', () => {
    const wrapper = mountNotice({ variant: 'danger' })
    expect(wrapper.text()).toBe('The active snapshot cannot be removed.')
    for (const selector of ['[role=alert]', '[role=status]', '[aria-live]', '[tabindex]']) {
      expect(wrapper.element.matches(selector), selector).toBe(false)
      expect(wrapper.find(selector).exists(), selector).toBe(false)
    }
  })

  it.each([
    ['info', 'Information'],
    ['warning', 'Warning'],
    ['danger', 'Error'],
  ] as const)('says that it is %s without relying on colour', (variant, name) => {
    const wrapper = mountNotice({ variant })
    expect(wrapper.classes()).toContain(`text-${variant === 'danger' ? 'error' : variant}`)
    expect(wrapper.find('[role=img]').attributes('aria-label')).toBe(name)
    expect(wrapper.find('svg').attributes('aria-hidden')).toBe('true')
  })

  it('informs by default', () => {
    expect(mountNotice().classes()).toContain('text-info')
  })

  it('can be a plain remark', () => {
    const wrapper = mountNotice({ variant: 'secondary' })
    expect(wrapper.classes().filter((c) => /^text-(info|warning|error)$/.test(c))).toEqual([])
    expect(wrapper.find('[role=img]').exists()).toBe(false)
  })

  it('shows its actions under the text', () => {
    expect(mountNotice().find('button').exists()).toBe(false)
    const wrapper = mountNotice({}, { actions: '<button>Check for updates</button>' })
    const [text, button] = [wrapper.find('p').element, wrapper.find('button').element]
    expect(text.contains(button)).toBe(false)
    expect(text.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })
})
