import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import TagSelectField from '../TagSelectField.vue'

/** Bound as `v-model` would bind it. */
function mountField(modelValue: string[] = []) {
  const field = mount(TagSelectField, {
    props: {
      id: 'networks',
      label: 'Source networks',
      modelValue,
      'onUpdate:modelValue': (value: string[]) => field.setProps({ modelValue: value }),
    },
    attachTo: document.body,
  })
  return field
}
const model = (field: ReturnType<typeof mountField>) => field.props('modelValue')

describe('TagSelectField without options', () => {
  it('turns typed text into a value on a comma or a space, and clears it', async () => {
    const field = mountField(['10.0.0.0/8'])
    const input = field.get<HTMLInputElement>('input#networks')
    await input.setValue('192.168.1.0/24')
    await input.trigger('keydown', { key: ',' })
    await flushPromises()
    expect(model(field)).toEqual(['10.0.0.0/8', '192.168.1.0/24'])
    expect(input.element.value).toBe('')
    // A space right after the comma adds nothing.
    await input.trigger('keydown', { key: ' ' })
    await flushPromises()
    expect(model(field)).toEqual(['10.0.0.0/8', '192.168.1.0/24'])
    await input.setValue('fd00::/8')
    await input.trigger('keydown', { key: ' ' })
    await flushPromises()
    expect(model(field)).toEqual(['10.0.0.0/8', '192.168.1.0/24', 'fd00::/8'])
    field.unmount()
  })

  it('names the remove button of each value', () => {
    const field = mountField(['10.0.0.0/8', 'fd00::/8'])
    const labels = field.findAll('.v-chip__close').map((b) => b.attributes('aria-label'))
    expect(labels).toEqual(['Remove 10.0.0.0/8', 'Remove fd00::/8'])
    field.unmount()
  })
})
