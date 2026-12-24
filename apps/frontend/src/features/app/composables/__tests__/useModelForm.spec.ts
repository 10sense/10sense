import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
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
const write = vi.fn<(detail: ModelDetail, form: ModelValues) => Promise<unknown>>()
let editor: EditorSlice<ModelValues, ModelDetail>
let form: ReturnType<typeof useModelForm<typeof model>>
/** What the firewall answers to a save. */
let answer: unknown
/** The record in the route. */
const recordId = ref('a1')

async function open() {
  check.mockReset().mockReturnValue({})
  answer = { result: 'saved' }
  recordId.value = 'a1'
  write.mockReset().mockImplementation(async () => answer)
  editor = reactive(
    editorSlice<ModelValues, ModelDetail>({
      errors: { load: message('Load.'), save: message('Save.'), rejected: message('Rejected.') },
      notify: { created: 'common.save', saved: 'common.save' },
      prefix: 'acl',
      read: async (id) => ({
        id: id ?? null,
        form: { ...saved },
        options: { action: [{ value: 'allow', label: 'Allow' }] },
      }),
      write,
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
        id: () => recordId.value,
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

  it('saves a field whose condition fails as loaded, when the firewall refuses its value', async () => {
    vi.useFakeTimers()
    onTestFinished(() => void vi.useRealTimers())
    editor.verify = async () => ({ networks: 'Invalid network.' })
    form.tags('networks')['onUpdate:modelValue'](['x'])
    form.check('enabled')['onUpdate:modelValue'](false)
    await nextTick()
    await vi.advanceTimersByTimeAsync(300)
    expect(form.invalid).toBe(false)
    await form.save()
    expect(write.mock.calls[0]?.[1]).toMatchObject({ enabled: false, networks: ['10.0.0.0/8'] })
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

  describe('a field that shows for its message', () => {
    const reject = async (field: string) => {
      answer = { result: 'failed', validations: { [`acl.${field}`]: 'Bad.' } }
      await form.save()
      await flushPromises()
    }

    it('stays through an edit though its condition fails, until the condition has held', async () => {
      form.check('enabled')['onUpdate:modelValue'](false)
      await reject('networks')
      expect(form.applies('networks')).toBe(true)
      form.tags('networks')['onUpdate:modelValue'](['10.0.0.0/16'])
      expect(form.tags('networks').error).toBeUndefined()
      expect(form.applies('networks')).toBe(true)
      await flushPromises()
      expect(form.applies('networks')).toBe(true)

      form.check('enabled')['onUpdate:modelValue'](true)
      await flushPromises()
      form.check('enabled')['onUpdate:modelValue'](false)
      await flushPromises()
      expect(form.applies('networks')).toBe(false)
    })

    it('stays through an edit when advanced', async () => {
      await reject('name')
      expect(form.revealed('name')).toBe(true)
      form.text('name')['onUpdate:modelValue']('l')
      await flushPromises()
      expect(form.text('name').error).toBeUndefined()
      expect(form.revealed('name')).toBe(true)
    })

    it('stays once a required one is filled in', async () => {
      expect(form.revealed('description')).toBe(true)
      form.text('description')['onUpdate:modelValue']('x')
      await flushPromises()
      expect(form.revealed('description')).toBe(true)
    })

    it('goes with advanced mode, when nothing is wrong with it any more', async () => {
      form.text('description')['onUpdate:modelValue']('x')
      form.advanced = true
      await flushPromises()
      form.advanced = false
      await flushPromises()
      expect(form.revealed('description')).toBe(false)
    })

    it('goes when an advanced one stops applying', async () => {
      await reject('networks')
      form.tags('networks')['onUpdate:modelValue'](['10.0.0.0/16'])
      await flushPromises()
      expect(form.revealed('networks')).toBe(true)
      form.check('enabled')['onUpdate:modelValue'](false)
      await flushPromises()
      expect(form.revealed('networks')).toBe(false)
    })

    it('starts over with another record', async () => {
      await reject('name')
      recordId.value = 'a2'
      await flushPromises()
      expect(form.draft?.name).toBe('lan')
      expect(form.revealed('name')).toBe(false)
    })
  })
})
