import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import type { ModelField, ModelOptions, ModelValues } from '@/lib/model/wire'
import { msg } from '@shared/i18n/message'
import { settingsFormSlice } from '@/store/slices'
import type { FormValidator } from '@/features/app/validation/formValidator'
import { isOpen, panelOf, toggle } from '@/tests/advancedPanels'
import { INVALID_HINT, isHeld, saveHint } from '@/tests/saveButton'
import SettingsForm from '../../SettingsForm.vue'
import FormFields from '../FormFields.vue'
import SettingsPanel from '../SettingsPanel.vue'

enableAutoUnmount(afterEach)
beforeEach(() => setActivePinia(createPinia()))

const fields: ModelField[] = [
  ...['a', 'b', 'c', 'd', 'e'].map((key) => ({ key, kind: 'text' as const })),
  ...['f', 'g'].map((key) => ({ key, kind: 'custom' as const })),
]
const input = (key: string) => document.getElementById(`x-${key}`)!
const drawn = () =>
  [...document.querySelectorAll('[id^="x-"]')].map(({ id }) => id).filter((id) => /^x-.$/.test(id))

/** `d`, a panel of `c` and `a`, then `b`; `e` in a panel of its own. */
async function mountForm(
  hidden: (values: ModelValues) => readonly string[] = () => [],
  layout = () => [
    h(FormFields, { keys: ['d'] }),
    h(SettingsPanel, { keys: ['c', 'a'], title: 'Middle' }),
    h(FormFields, { keys: ['b'] }),
    h(SettingsPanel, { keys: ['e'] }),
  ],
  validator?: FormValidator<ModelValues>
) {
  const form = settingsFormSlice<ModelValues, ModelOptions>({
    errors: {
      load: msg('routing.routes.errors.load'),
      save: msg('routing.routes.errors.save'),
      rejected: msg('routing.routes.errors.rejected'),
    },
    saved: 'routing.routes.apply.applied',
    id: 'settings:test',
    read: async () => ({
      form: { a: '1', b: '2', c: '3', d: '4', e: '5', f: '6', g: '7' },
      options: {},
    }),
    write: async () => ({ saved: false, validations: { a: 'A?', b: 'B?', d: 'D?' } }),
    validator,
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

/** Types into a field, as a user would. */
function type(key: string, value: string) {
  const control = input(key) as HTMLInputElement
  control.value = value
  control.dispatchEvent(new Event('input'))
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
    type('a', '9')
    expect(form.form!.a).toBe('9')
  })

  it('leaves out hidden fields, and a panel with nothing else', async () => {
    await mountForm(() => ['a', 'e'])
    expect(drawn()).toEqual(['x-d', 'x-c', 'x-b'])
    expect(document.querySelectorAll('.v-expansion-panel')).toHaveLength(1)
  })

  it('does not check a hidden field, which would keep Save disabled out of sight', async () => {
    /** `a` and `b` fail their checks, but for those skipped. */
    const validator: FormValidator<ModelValues> = {
      check: (_, skip = []) =>
        Object.fromEntries(
          ['a', 'b']
            .filter((key) => !skip.includes(key))
            .map((key) => [key, msg('routing.routes.errors.rejected')])
        ),
      required: () => [],
      covers: () => true,
    }
    await mountForm(() => ['a', 'b'], undefined, validator)
    type('c', '9')
    await flushPromises()
    expect(isHeld()).toBe(false)
    document.body.innerHTML = ''
    await mountForm(() => ['a'], undefined, validator)
    type('c', '9')
    await flushPromises()
    expect(isHeld()).toBe(true)
    expect(saveHint()).toBe(INVALID_HINT)
  })

  it("gives a custom field's control to the template, in a panel too", async () => {
    const custom = ({ id }: { id: string }) => h('output', { id })
    await mountForm(undefined, () => [
      h(FormFields, { keys: ['d', 'f'] }, { custom }),
      h(SettingsPanel, { keys: ['g'] }, { custom }),
    ])
    expect(input('f').tagName).toBe('OUTPUT')
    expect(panelOf(input('g'))).not.toBeNull()
  })

  it('opens the panel of a rejected field, and lists the errors in the order of the page', async () => {
    await mountForm()
    type('e', '9')
    await flushPromises()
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
    await expect(mountForm(undefined, () => [h(FormFields, { keys: ['z'] })])).rejects.toThrow(
      "The form has no field 'z'"
    )
  })
})
