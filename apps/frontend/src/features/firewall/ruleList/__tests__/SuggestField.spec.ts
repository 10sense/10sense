import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import SuggestField from '../SuggestField.vue'

enableAutoUnmount(afterEach)

const networks = [{ value: 'lan', label: 'LAN network' }]
const ports = [
  { value: '', label: 'any' },
  { value: 'https', label: 'HTTPS (443)' },
]

function mountField(modelValue: string, options = networks) {
  return mount(SuggestField, {
    props: { id: 'f', label: 'Field', placeholder: 'Interface address', options, modelValue },
    attachTo: document.body,
  })
}
const input = (wrapper: ReturnType<typeof mountField>) =>
  wrapper.get<HTMLInputElement>('input#f').element

describe('SuggestField', () => {
  it('shows a choice by its label, and anything else as typed', () => {
    expect(input(mountField('lan')).value).toBe('LAN network')
    expect(input(mountField('10.0.0.0/8')).value).toBe('10.0.0.0/8')
  })

  it('shows the placeholder while empty', () => {
    const field = input(mountField(''))
    expect(field.value).toBe('')
    expect(field.placeholder).toBe('Interface address')
  })

  it('shows the empty option where there is one', () => {
    expect(input(mountField('', ports)).value).toBe('any')
  })
})
