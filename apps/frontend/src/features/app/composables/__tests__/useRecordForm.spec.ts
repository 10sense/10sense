import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text as message } from '@shared/i18n/message'
import type { FormValidator } from '@/features/app/validation/formValidator'
import type { ModelValues } from '@/lib/model/wire'
import { bool, defineModel, list, option, text, type ModelValuesOf } from '@/lib/model/schema'
import { actionSlice, editorSlice, type EditorSlice, type ModelDetail } from '@/store/slices'
import { useRecordForm } from '../useRecordForm'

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
let form: ReturnType<typeof useRecordForm<typeof model>>
/** What the firewall answers to a save. */
let answer: unknown
let editor: EditorSlice<ModelValues, ModelDetail>
/** What a new record has, where it differs from `saved`. */
let blank: ModelValues
const removed = vi.fn<(id: string, name: string) => Promise<void>>(async () => {})
const removal = actionSlice<[id: string, name: string]>({
  failed: message('Remove.'),
  run: removed,
})

async function open({ defaults = false } = {}) {
  check.mockReset().mockReturnValue({})
  answer = { result: 'saved' }
  editor = reactive(
    editorSlice<ModelValues, ModelDetail>({
      errors: { load: message('Load.'), save: message('Save.'), rejected: message('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      prefix: 'acl',
      read: async (id) => ({
        id: id ?? null,
        form: { ...saved, ...(id === undefined && blank) },
        options: { action: [{ value: 'allow', label: 'Allow' }] },
      }),
      write: async () => answer,
      describe: (values) => String(values.name),
      validator: {
        check,
        required: () => ['description'],
        covers: () => true,
        numbered: (key) => key === 'action',
      },
      onSaved: async () => {},
    })
  ) as EditorSlice<ModelValues, ModelDetail>

  const Drawer = defineComponent({
    setup() {
      form = useRecordForm({
        schema: model,
        editor,
        id: () => 'a1',
        closeTo: '/list',
        idPrefix: 'acl',
        textBase: 'services.unbound.acls',
        applies: { networks: (draft: Form) => draft.enabled },
        dependsOn: { name: ['description'] },
        defaults,
        name: (values) => values.name,
        removal,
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

beforeEach(() => {
  blank = {}
  return open()
})

describe('useRecordForm', () => {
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

  it("names the record and titles its drawer from the form's texts", () => {
    expect(form.name).toBe('lan')
    expect(form.drawer.title).toBe('Access list')
  })

  it("gives the record's removal its texts, and removes the record by its name", async () => {
    const binding = form.removal
    expect(binding).toMatchObject({
      id: 'acl-danger',
      action: removal,
      label: 'Remove access list',
    })
    expect(binding.title).not.toBe('')
    expect(binding.message).not.toBe('')
    binding.onConfirm()
    await flushPromises()
    expect(removed).toHaveBeenCalledExactlyOnceWith('a1', 'lan')
  })

  it('does not show a field the record lacks', () => {
    expect(form.applies('later')).toBe(false)
  })

  it('shows a panel while one of its fields applies', async () => {
    expect(form.panel('networks').shown).toBe(true)
    form.check('enabled')['onUpdate:modelValue'](false)
    expect(form.panel('networks').shown).toBe(false)
    expect(form.panel('networks', 'name').shown).toBe(true)
    expect(form.panel('later').shown).toBe(false)
  })

  it('tells a panel that a field in it has a message, or is required and empty', async () => {
    expect(form.panel('name', 'action').attention).toBe(false)
    expect(form.panel('name', 'description').attention).toBe(true)
    form.set('description', 'x')
    expect(form.panel('name', 'description').attention).toBe(false)
    answer = { result: 'failed', validations: { 'acl.name': 'Taken.' } }
    await form.save()
    expect(form.panel('name', 'description').attention).toBe(true)
  })

  it('counts the fields of a panel that differ from the defaults, once these are there', async () => {
    expect(form.panel('name').customized).toBe(0)
    // The firewall numbers `action` itself: a new record's is never this one's.
    blank = { name: '', networks: [], action: 'next' }
    await open({ defaults: true })
    expect(form.panel('name', 'networks', 'action', 'later').customized).toBe(2)
    form.set('networks', [])
    expect(form.panel('name', 'networks', 'action').customized).toBe(1)
    // One that does not apply has nothing to tell.
    form.set('networks', ['10.0.0.0/8'])
    form.set('enabled', false)
    expect(form.panel('name', 'networks').customized).toBe(1)
  })
})
