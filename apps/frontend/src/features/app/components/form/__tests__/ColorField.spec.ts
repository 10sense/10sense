import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { VColorPicker } from 'vuetify/components/VColorPicker'
import ColorField from '../ColorField.vue'

enableAutoUnmount(afterEach)

const mountField = (modelValue: string) =>
  mount(ColorField, {
    props: {
      id: 'category-color',
      label: 'Color',
      modelValue,
      'onUpdate:modelValue': (value: string) => void field.setProps({ modelValue: value }),
    },
    attachTo: document.body,
  })
let field: ReturnType<typeof mountField>

describe('ColorField', () => {
  it('shows the colour typed, six hex digits without #, on its swatch', async () => {
    field = mountField('ff0000')
    const swatch = field.get('button')
    expect(swatch.attributes('aria-label')).toBe('Pick a color')
    expect(swatch.attributes('style')).toContain('rgb(255, 0, 0)')
    await field.get('input').setValue('12ab')
    // Not a colour (yet): the swatch is empty.
    expect(field.props('modelValue')).toBe('12ab')
    expect(field.get('button').attributes('style') ?? '').not.toContain('rgb(')
  })

  it('sets the colour picked, without #', async () => {
    field = mountField('')
    await field.get('button').trigger('click')
    await flushPromises()
    const picker = field.findComponent(VColorPicker)
    expect(picker.props('modes')).toEqual(['hex'])
    picker.vm.$emit('update:modelValue', '#00FF00')
    await flushPromises()
    expect(field.props('modelValue')).toBe('00FF00')
  })
})
