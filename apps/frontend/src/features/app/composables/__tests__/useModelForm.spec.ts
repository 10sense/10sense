import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text as message } from '@shared/i18n/message'
import type { FormValidator } from '@/features/app/validation/formValidator'
import type { ModelValues } from '@/lib/modelForm'
import { bool, defineModel, list, option, text, type ModelValuesOf } from '@/lib/modelSchema'
import { editorSlice, type EditorSlice, type ModelDetail } from '@/store/slices'
import { useModelForm } from '../useModelForm'

enableAutoUnmount(afterEach)

const model = defineModel({
  enabled: bool(),
  name: text(),
  description: text(),
  action: option(),
  networks: list(),
  later: text({ optional: true }),
})
type Form = ModelValuesOf<typeof model>

const saved: ModelValues = {
  enabled: true,
  name: 'lan',
  description: '',
  action: 'allow',
  networks: ['10.0.0.0/8'],
}
const check = vi.fn<FormValidator<ModelValues>['check']>()
let form: ReturnType<typeof useModelForm<typeof model>>
/** What the firewall answers to a save. */
let answer: unknown

async function open() {
  check.mockReset().mockReturnValue({})
  answer = { result: 'saved' }
  const editor = reactive(
    editorSlice<ModelValues, ModelDetail>({
      errors: { load: message('Load.'), save: message('Save.'), rejected: message('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      prefix: 'acl',
      read: async (id) => ({
        id: id ?? null,
        form: { ...saved },
        options: { action: [{ value: 'allow', label: 'Allow' }] },
      }),
      write: async () => answer,
      describe: (values) => String(values.name),
      validator: { check, required: () => ['description'], covers: () => true },
      onSaved: async () => {},
    })
  ) as EditorSlice<ModelValues, ModelDetail>

  const Drawer = defineComponent({
    setup() {
      form = useModelForm({
        schema: model,
        editor,
        id: () => 'a1',
        closeTo: '/list',
        idPrefix: 'acl',
        textBase: 'services.unbound.acls',
        applies: { networks: (draft: Form) => draft.enabled },
        dependsOn: { name: ['description'] },
      })
      return () => h('p')
    },
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: Drawer }],
  })
  await router.push('/')
  mount(Drawer, { global: { plugins: [router] } })
  await flushPromises()
}

beforeEach(open)

describe('useModelForm', () => {
  it('binds a field: its id, texts, value and updates', () => {
    const name = form.text('name')
    expect(name).toMatchObject({
      id: 'acl-name',
      label: 'Access List Name',
      modelValue: 'lan',
      required: false,
    })
    name['onUpdate:modelValue']('wan')
    expect(form.draft?.name).toBe('wan')
    expect(form.check('enabled').modelValue).toBe(true)
  })

  it('is dirty while a value differs from the loaded one, edited or set', () => {
    expect(form.dirty).toBe(false)
    form.text('name')['onUpdate:modelValue']('wan')
    expect(form.dirty).toBe(true)
    form.text('name')['onUpdate:modelValue']('lan')
    expect(form.dirty).toBe(false)
    form.set('networks', [])
    expect(form.dirty).toBe(true)
  })

  it('gives a select its options, and marks a required field', () => {
    expect(form.select('action').options).toEqual([{ value: 'allow', label: 'Allow' }])
    expect(form.text('description')).toMatchObject({ required: true, placeholder: 'Required' })
  })

  it('neither shows nor checks a field whose condition fails', async () => {
    expect(form.applies('networks')).toBe(true)
    form.check('enabled')['onUpdate:modelValue'](false)
    await flushPromises()
    expect(form.applies('networks')).toBe(false)
    expect(check).toHaveBeenLastCalledWith(expect.anything(), ['networks'])
  })

  it('drops the message of a save when a field that it depends on changes', async () => {
    answer = { result: 'failed', validations: { 'acl.name': 'Taken.' } }
    await form.save()
    expect(form.text('name').error).toBe('Taken.')
    form.text('description')['onUpdate:modelValue']('x')
    await flushPromises()
    expect(form.text('name').error).toBeUndefined()
  })

  it('gives its drawer the form’s id, from the prefix', () => {
    expect(form.drawer).toMatchObject({ formId: 'acl-form', ready: true })
  })

  it('disables Save in its drawer while a check fails, and says why', async () => {
    check.mockReturnValue({ name: message('Bad.') })
    form.text('name')['onUpdate:modelValue']('x')
    await flushPromises()
    expect(form.drawer.saveDisabled).toBe(true)
    expect(form.drawer.saveHint).toEqual(expect.any(String))
  })

  it('does not show a field the record lacks', () => {
    expect(form.applies('later')).toBe(false)
  })

  it('reveals an advanced field in advanced mode, or while it is required and empty', () => {
    expect(form.revealed('name')).toBe(false)
    expect(form.revealed('description')).toBe(true)
    form.advanced = true
    expect(form.revealed('name')).toBe(true)
  })
})
