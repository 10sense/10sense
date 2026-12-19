import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MiddleTruncate from '../MiddleTruncate.vue'

describe('MiddleTruncate', () => {
  it.each([
    ['abcdef', 'abc', 'def'],
    ['abcde', 'abc', 'de'],
    ['ab cd', 'ab ', 'cd'],
    ['a😀b', 'a😀', 'b'],
    ['', '', ''],
  ])('splits "%s" in halves, with all of it still there', (text, start, end) => {
    const wrapper = mount(MiddleTruncate, { props: { text } })
    expect(wrapper.get('.start').element.textContent).toBe(start)
    expect(wrapper.get('.end').element.textContent).toBe(end)
    expect(wrapper.element.textContent).toBe(text)
    expect(wrapper.attributes('title')).toBe(text)
  })
})
