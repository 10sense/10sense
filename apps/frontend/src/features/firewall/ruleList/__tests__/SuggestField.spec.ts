import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { VCombobox } from 'vuetify/components/VCombobox'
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

describe('SuggestField, multiple', () => {
  const options = [
    { value: 'any', label: 'any' },
    { value: 'lan', label: 'LAN network' },
  ]
  function mountMany(modelValue: string) {
    return mount(SuggestField, {
      props: { id: 'f', label: 'Field', options, modelValue, multiple: true },
      attachTo: document.body,
    })
  }
  const choose = async (wrapper: ReturnType<typeof mountMany>, values: string[]) => {
    wrapper.getComponent(VCombobox).vm.$emit('update:modelValue', values)
    await wrapper.vm.$nextTick()
    return wrapper.emitted('update:modelValue')!.at(-1)![0]
  }

  it('shows each value as a chip, a choice by its label', () => {
    const chips = mountMany('lan,10.0.0.0/8').findAll('.v-chip')
    expect(chips.map((chip) => chip.text())).toEqual(['LAN network', '10.0.0.0/8'])
  })

  it('keeps the values comma separated, trimmed and once each', async () => {
    expect(await choose(mountMany('lan'), ['lan', ' 10.0.0.0/8 ', 'lan'])).toBe('lan,10.0.0.0/8')
  })

  it('keeps "any" alone: choosing it replaces the others, another replaces it', async () => {
    expect(await choose(mountMany('lan,10.0.0.0/8'), ['lan', '10.0.0.0/8', 'any'])).toBe('any')
    expect(await choose(mountMany('any'), ['any', 'lan'])).toBe('lan')
  })
})
