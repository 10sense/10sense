import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { ModelOptions, ModelValues } from '@/lib/modelForm'
import { msg } from '@shared/i18n/message'
import { settingsFormSlice } from '@/store/slices'
import { isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import SettingsForm from '../../SettingsForm.vue'
import SettingsFields from '../SettingsFields.vue'
import SettingsPanel from '../SettingsPanel.vue'

enableAutoUnmount(afterEach)
beforeEach(() => setActivePinia(createPinia()))

const fields = ['a', 'b', 'c', 'd', 'e'].map((key) => ({ key, kind: 'text' as const }))
const input = (key: string) => document.getElementById(`x-${key}`)!
const drawn = () =>
  [...document.querySelectorAll('[id^="x-"]')].map(({ id }) => id).filter((id) => /^x-.$/.test(id))

/** `d`, a panel of `c` and `a`, then `b`; `e` in a panel of its own. */
async function mountForm(
  hidden: (values: ModelValues) => readonly string[] = () => [],
  layout = () => [
    h(SettingsFields, { keys: ['d'] }),
    h(SettingsPanel, { keys: ['c', 'a'], title: 'Middle' }),
    h(SettingsFields, { keys: ['b'] }),
    h(SettingsPanel, { keys: ['e'] }),
  ]
) {
  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('routing.routes.errors.load'),
      save: msg('routing.routes.errors.save'),
      rejected: msg('routing.routes.errors.rejected'),
    },
    saved: 'routing.routes.apply.applied',
    id: 'settings:test',
    read: async () => ({ form: { a: '1', b: '2', c: '3', d: '4', e: '5' }, options: {} }),
    write: async () => ({ saved: false, validations: { a: 'A?', b: 'B?', d: 'D?' } }),
  })
  await form.load()
  mount(
    defineComponent(
      () => () =>
        h(
          SettingsForm,
          {
            form,
            idPrefix: 'x',
            fieldLabel: (key: string) => key.toUpperCase(),
            model: { fields, textBase: 'x', hidden, defaults: { a: '1', c: '0' } },
          } as never,
          { default: layout }
        )
    ),
    { attachTo: document.body }
  )
  await flushPromises()
  return form
}

describe('the layout of a settings form', () => {
  it('has the fields where the template puts them, panels in between included', async () => {
    await mountForm()
    expect(drawn()).toEqual(['x-d', 'x-c', 'x-a', 'x-b', 'x-e'])
    expect(panelOf(input('c'))).toBe(panelOf(input('a')))
    expect(input('b').closest('.v-expansion-panel')).toBeNull()
    expect(toggle(panelOf(input('a'))).textContent).toBe('Middle1 customized')
  })

  it('writes to the form', async () => {
    const form = await mountForm()
    const control = input('a') as HTMLInputElement
    control.value = '9'
    control.dispatchEvent(new Event('input'))
    expect(form.form!.a).toBe('9')
  })

  it('leaves out hidden fields, and a panel with nothing else', async () => {
    await mountForm(() => ['a', 'e'])
    expect(drawn()).toEqual(['x-d', 'x-c', 'x-b'])
    expect(document.querySelectorAll('.v-expansion-panel')).toHaveLength(1)
  })

  it('opens the panel of a rejected field, and lists the errors in the order of the page', async () => {
    await mountForm()
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(isOpen(panelOf(input('a')))).toBe(true)
    expect(isOpen(panelOf(input('e')))).toBe(false)
    expect([...document.querySelectorAll('.v-alert li a')].map((a) => a.textContent)).toEqual([
      'D',
      'A',
      'B',
    ])
  })

  it('does not take a key the form does not have', async () => {
    await expect(mountForm(undefined, () => [h(SettingsFields, { keys: ['z'] })])).rejects.toThrow(
      "The form has no field 'z'"
    )
  })
})
