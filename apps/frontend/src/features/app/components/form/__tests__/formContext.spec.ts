import { afterEach, beforeEach, expect, it } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { text as message } from '@shared/i18n/message'
import type { ModelRules } from '@shared/api/modelRules'
import type { ModelOptions, ModelValues } from '@/lib/modelForm'
import { bool, defineModel, option, schemaFields, text } from '@/lib/modelSchema'
import { modelValidator } from '@/features/app/validation/formValidator'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { editorSlice, settingsFormSlice, type EditorSlice, type ModelDetail } from '@/store/slices'
import { isOpen, panelOf } from '@/tests/advancedPanels'
import SettingsForm from '../../SettingsForm.vue'
import type { FieldBinders } from '../fieldBinders'
import SettingsFields from '../SettingsFields.vue'
import SettingsPanel from '../SettingsPanel.vue'

enableAutoUnmount(afterEach)
beforeEach(() => setActivePinia(createPinia()))

// One model, in a record's drawer and in a settings tab: the texts are Unbound's access lists'.
const model = defineModel({ enabled: bool(), name: text(), action: option(), description: text() })
const fields = schemaFields(model)
const rules: ModelRules = {
  name: { required: true },
  description: { type: 'IntegerField' },
}
const stored: ModelValues = { enabled: true, name: 'lan', action: 'allow', description: '7' }
const choices: ModelOptions = { action: [{ value: 'allow', label: 'Allow' }] }
const texts = { load: message('Load.'), save: message('Save.'), rejected: message('Rejected.') }
const validator = modelValidator(fields, rules)

/** The fields, by key: `name` first, the rest in a panel. */
const layout = () => [
  h(SettingsFields, { keys: ['name'] }),
  h(SettingsPanel, { keys: ['enabled', 'action', 'description'] }),
]
/** A binder's props without its handler, which is a function of its own each time. */
const props = (binding: object) =>
  Object.fromEntries(Object.entries(binding).filter(([key]) => !key.startsWith('on')))
/** What the page shows of a field: its control's id, value and keyboard, and whether it is in a panel. */
const drawn = () =>
  ['name', 'enabled', 'action', 'description'].map((key) => {
    const control = document.getElementById(`acl-${key}`) as HTMLInputElement
    return {
      key,
      value: control.type === 'checkbox' ? String(control.checked) : control.value,
      inputMode: control.inputMode,
      inPanel: control.closest('.v-expansion-panel') !== null,
      open: control.closest('.v-expansion-panel') ? isOpen(panelOf(control)) : null,
    }
  })

async function inDrawer() {
  const editor = reactive(
    editorSlice<ModelValues, ModelDetail>({
      errors: texts,
      notify: { created: 'common.save', saved: 'common.save' },
      prefix: 'acl',
      read: async (id) => ({ id: id ?? null, form: { ...stored }, options: choices }),
      write: async () => ({ result: 'saved' }),
      describe: (values) => String(values.name),
      validator,
      onSaved: async () => {},
    })
  ) as EditorSlice<ModelValues, ModelDetail>
  let form!: ReturnType<typeof useModelForm<typeof model>>
  const Drawer = defineComponent({
    setup() {
      form = useModelForm({
        schema: model,
        editor,
        id: () => 'a1',
        closeTo: '/',
        idPrefix: 'acl',
        textBase: 'services.unbound.acls',
      })
      return () => (form.draft ? h('div', layout()) : null)
    },
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: Drawer }],
  })
  await router.push('/')
  const wrapper = mount(Drawer, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { form, wrapper }
}

async function onPage() {
  const slice = settingsFormSlice<ModelValues, ModelOptions>({
    errors: texts,
    saved: 'common.save',
    id: 'settings:test',
    read: async () => ({ form: { ...stored }, options: choices }),
    write: async () => ({ saved: true }),
    validator,
  })
  await slice.load()
  let bind!: FieldBinders
  const wrapper = mount(
    defineComponent(
      () => () =>
        h(
          SettingsForm,
          {
            form: slice,
            idPrefix: 'acl',
            model: { fields, textBase: 'services.unbound.acls' },
          } as never,
          // h() cannot type the slot of a generic component.
          {
            default: (slot: { bind: FieldBinders }) => {
              bind = slot.bind
              return layout()
            },
          } as never
        )
    ),
    { attachTo: document.body }
  )
  await flushPromises()
  return { bind, wrapper }
}

it('gives a field the same props in a drawer and in a settings tab', async () => {
  const drawer = await inDrawer()
  const inTheDrawer = {
    name: props(drawer.form.text('name')),
    description: props(drawer.form.text('description')),
    enabled: props(drawer.form.check('enabled')),
    action: props(drawer.form.select('action')),
  }
  drawer.wrapper.unmount()
  const page = await onPage()
  expect({
    name: props(page.bind.text('name')),
    description: props(page.bind.text('description')),
    enabled: props(page.bind.check('enabled')),
    action: props(page.bind.select('action')),
  }).toEqual(inTheDrawer)
  expect(inTheDrawer.name).toMatchObject({ id: 'acl-name', required: true, modelValue: 'lan' })
  expect(inTheDrawer.description).toMatchObject({ inputmode: 'numeric' })
})

it('places the fields by key the same in a drawer and in a settings tab', async () => {
  const drawer = await inDrawer()
  const inTheDrawer = drawn()
  drawer.wrapper.unmount()
  await onPage()
  expect(drawn()).toEqual(inTheDrawer)
  expect(inTheDrawer).toEqual([
    { key: 'name', value: 'lan', inputMode: '', inPanel: false, open: null },
    { key: 'enabled', value: 'true', inputMode: '', inPanel: true, open: false },
    { key: 'action', value: 'Allow', inputMode: '', inPanel: true, open: false },
    { key: 'description', value: '7', inputMode: 'numeric', inPanel: true, open: false },
  ])
})

it("writes a field placed by key to the drawer's draft", async () => {
  const { form } = await inDrawer()
  const control = document.getElementById('acl-name') as HTMLInputElement
  control.value = 'wan'
  control.dispatchEvent(new Event('input'))
  expect(form.draft?.name).toBe('wan')
  expect(form.dirty).toBe(true)
})
