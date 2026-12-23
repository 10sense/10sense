import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import SelectField from '../SelectField.vue'

enableAutoUnmount(afterEach)

const mountField = () => {
  const field = mount(SelectField, {
    attachTo: document.body,
    props: {
      id: 'language',
      label: 'Language',
      modelValue: 'en',
      options: [
        { value: 'en', label: 'English' },
        { value: 'de', label: 'German' },
      ],
    },
  })
  const input = field.get<HTMLInputElement>('input#language').element
  input.setSelectionRange(7, 7)
  return input
}
const selected = (input: HTMLInputElement) =>
  input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0)

describe('SelectField', () => {
  it('selects the chosen label on focus, so that typing starts a new search', async () => {
    const input = mountField()
    input.focus()
    await vi.waitFor(() => expect(selected(input)).toBe('English'))
  })

  it('leaves the search alone when focus returns from the open list', async () => {
    const input = mountField()
    const list = document.createElement('div')
    list.className = 'v-autocomplete__content'
    document.body.append(list)
    input.dispatchEvent(new FocusEvent('focus', { relatedTarget: list }))
    await new Promise((resolve) => setTimeout(resolve, 10))
    list.remove()
    expect(selected(input)).toBe('')
  })
})
