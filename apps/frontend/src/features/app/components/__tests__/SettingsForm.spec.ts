import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, onMounted, ref, type Component } from 'vue'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { text } from '@shared/i18n/message'
import { settingsFormSlice, type SaveOutcome, type SettingsFormSlice } from '@/store/slices'
import { framePerPage } from '../../composables/pageFrame'
import { tabSampleKey } from '../apiNotice'
import { answerLeave, installLeaveGuard, isAskingToLeave } from '../../leaveGuard'
import { modelValidator } from '@/features/app/validation/formValidator'
import TextField from '../form/TextField.vue'
import SettingsForm from '../SettingsForm.vue'

enableAutoUnmount(afterEach)

const read = vi.fn<() => Promise<{ form: { name: string }; options: null }>>()
const write = vi.fn<() => Promise<SaveOutcome>>()
let slice: SettingsFormSlice<{ name: string }>
let router: Router
/** The tab shows samples (`TabPage`). */
const sample = ref(false)
/** Save's text where it does more than save. */
const submitLabel = ref<string>()
const savesUnchanged = ref(false)
const path = () => router.currentRoute.value.path
const field = () => document.querySelector<HTMLInputElement>('#name')

async function go(to: string) {
  void router.push(to)
  await flushPromises()
}
async function edit() {
  field()!.value = 'edited'
  field()!.dispatchEvent(new Event('input'))
  await flushPromises()
}

/** A page of tabs as the features build it (`pageRoutes`): its frame, the tabs and their drawers. */
beforeEach(async () => {
  document.body.innerHTML = ''
  sample.value = false
  submitLabel.value = undefined
  savesUnchanged.value = false
  read.mockReset().mockImplementation(async () => ({ form: { name: 'saved' }, options: null }))
  write.mockReset().mockResolvedValue({ saved: true })
  const error = text('Failed.')
  slice = settingsFormSlice({
    errors: { load: error, save: error, rejected: error },
    saved: 'common.save',
    id: 'test',
    read,
    write,
  })
  const Tab = defineComponent({
    // A generic component is not assignable to Component.
    components: { SettingsForm: SettingsForm as unknown as Component, TextField },
    setup() {
      onMounted(() => void slice.load())
      return { slice, submitLabel, savesUnchanged }
    },
    template: `
      <SettingsForm
        :form="slice"
        id-prefix="test"
        :submit-label="submitLabel"
        :saves-unchanged="savesUnchanged"
      >
        <template #default="{ form }">
          <input id="name" v-model="form.name" />
          <TextField id="labelled" v-model="form.name" name="name" label="Name" />
        </template>
      </SettingsForm>`,
  })
  const Frame = defineComponent({
    render: () => [h(RouterView), h(RouterView, { name: 'detail' })],
  })
  const Drawer = { template: '<p id="drawer" />' }
  const tab = async () => Tab
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/page',
        components: { default: framePerPage(async () => ({ default: Frame }), {}) },
        children: [
          { path: '/page/tab', components: { default: tab } },
          {
            path: '/page/tab/edit/:id',
            components: { default: tab, detail: async () => Drawer },
            props: { detail: true },
          },
          { path: '/page/other', components: { default: async () => ({ render: () => null }) } },
        ],
      },
    ],
  })
  installLeaveGuard(router)
  await router.push('/page/tab')
  mount(defineComponent({ render: () => h(RouterView) }), {
    attachTo: document.body,
    global: {
      plugins: [router],
      provide: { [tabSampleKey as symbol]: computed(() => sample.value) },
    },
  })
  await flushPromises()
})
afterEach(() => answerLeave(false))

it('asks before unsaved edits go with the tab, and keeps them', async () => {
  await edit()
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(true)
  answerLeave(false)
  await flushPromises()
  expect(path()).toBe('/page/tab')
  expect(field()!.value).toBe('edited')
})

it('does not ask when a drawer opens over the tab or closes, and keeps the edits', async () => {
  await edit()
  for (const to of ['/page/tab/edit/a', '/page/tab/edit/b', '/page/tab']) {
    await go(to)
    expect(path()).toBe(to)
    expect(field()!.value).toBe('edited')
  }
  // From a drawer the tab can be left too.
  await go('/page/tab/edit/a')
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(true)
})

it('does not ask without edits, or once they are saved', async () => {
  await go('/page/other')
  await go('/page/tab')
  await edit()
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
  expect(write).toHaveBeenCalledOnce()
  await go('/page/other')
  expect(path()).toBe('/page/other')
})

it('does not ask about edits of an earlier visit, which the load replaces', async () => {
  await edit()
  await go('/page/other')
  answerLeave(true)
  await flushPromises()
  read.mockReturnValue(new Promise(() => {}))
  await go('/page/tab')
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(false)
  expect(path()).toBe('/page/other')
})

it('does not ask about edits of samples, which cannot be saved', async () => {
  sample.value = true
  await edit()
  await go('/page/other')
  expect(isAskingToLeave.value).toBe(false)
  expect(path()).toBe('/page/other')
})

const save = () => document.querySelector<HTMLButtonElement>('button[type=submit]')!
/** A submit event without Save, as Enter in a field can give. */
async function submitForm() {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

it('has nothing to save after a load, until an edit', async () => {
  expect(save().getAttribute('aria-disabled')).toBe('true')
  expect(save().disabled).toBe(false)
  save().click()
  await submitForm()
  expect(write).not.toHaveBeenCalled()

  await edit()
  expect(save().hasAttribute('aria-disabled')).toBe(false)
  save().click()
  await flushPromises()
  expect(write).toHaveBeenCalledOnce()
})

it('has nothing to save again after a save, with the focus still on Save', async () => {
  await edit()
  save().focus()
  save().click()
  await flushPromises()
  expect(write).toHaveBeenCalledOnce()
  expect(save().textContent?.trim()).toBe('Save')
  expect(save().getAttribute('aria-disabled')).toBe('true')
  // A native `disabled` takes the focus away in a browser; jsdom leaves it.
  expect(save().disabled).toBe(false)
  expect(document.activeElement).toBe(save())
  save().click()
  await submitForm()
  expect(write).toHaveBeenCalledOnce()
})

it('verifies an edit before it can be saved', async () => {
  let answer!: (messages: null) => void
  slice.verify = () => new Promise((resolve) => (answer = resolve))
  await edit()
  expect(save().textContent?.trim()).toBe('Verifying…')
  expect(save().getAttribute('aria-disabled')).toBe('true')
  expect(save().disabled).toBe(false)
  save().click()
  await submitForm()
  expect(write).not.toHaveBeenCalled()

  // The check starts shortly after the edit.
  await vi.waitFor(() => expect(answer).toBeDefined())
  expect(save().textContent?.trim()).toBe('Verifying…')
  answer(null)
  await flushPromises()
  expect(save().textContent?.trim()).toBe('Save')
  save().click()
  await flushPromises()
  expect(write).toHaveBeenCalledOnce()
})

it('can be submitted without edits only where it saves unchanged, whatever the button says', async () => {
  submitLabel.value = 'Apply'
  await flushPromises()
  expect(save().textContent?.trim()).toBe('Apply')
  expect(save().getAttribute('aria-disabled')).toBe('true')
  save().click()
  await submitForm()
  expect(write).not.toHaveBeenCalled()

  savesUnchanged.value = true
  await flushPromises()
  expect(save().hasAttribute('aria-disabled')).toBe(false)
  save().click()
  await flushPromises()
  expect(write).toHaveBeenCalledOnce()
  await submitForm()
  expect(write).toHaveBeenCalledTimes(2)
})

it.each<[string, () => Promise<void> | void]>([
  ['Save', () => save().click()],
  ['Enter in a field', submitForm],
])('shows the messages and goes to the first field on %s while a check fails', async (_, press) => {
  slice.validator = modelValidator([{ key: 'name', kind: 'text' }], {
    name: { required: true },
  }) as typeof slice.validator
  read.mockResolvedValue({ form: { name: '' }, options: null })
  await go('/page/other')
  await go('/page/tab')
  const message = () => document.querySelector('#labelled-error')?.textContent?.trim()
  expect(message()).toBe('')

  await press()
  await flushPromises()
  expect(write).not.toHaveBeenCalled()
  expect(message()).toBe('Enter a value.')
  await vi.waitFor(() => expect(document.activeElement?.id).toBe('labelled'))
})
