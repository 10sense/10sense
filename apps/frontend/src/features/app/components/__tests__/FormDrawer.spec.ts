import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { text } from '@shared/i18n/message'
import { computed, defineComponent, reactive, ref, type Component } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { failure } from '@/lib/apiErrors'
import { httpError } from '@/tests/apiErrors'
import { recordToasts } from '@/tests/toasts'
import { INVALID_HINT, isHeld, saveButton, saveHint } from '@/tests/saveButton'
import { isOpen, panelOf } from '@/tests/advancedPanels'
import type { ModelValues } from '@/lib/model/wire'
import { modelValidator } from '@/features/app/validation/formValidator'
import { useFormChecks } from '../../composables/useFormChecks'
import AdvancedPanel from '../form/AdvancedPanel.vue'
import { panelState } from '../form/panelState'
import TextField from '../form/TextField.vue'
import FormDrawer from '../FormDrawer.vue'
import RemoveButton from '../RemoveButton.vue'
import type { DrawerEditor } from '../editorDrawer'
import type { SaveFlags } from '../saveState'

let router: Router
beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/list', component: { template: '<div />' } },
      { path: '/list/edit', component: { template: '<div />' } },
    ],
  })
  await router.push('/list/edit')
})

const editor = (over: Partial<DrawerEditor<{ name: string }>> = {}) => ({
  detail: { name: 'WAN' },
  loading: false,
  loadError: null,
  validations: {},
  saving: false,
  saveError: null,
  ...over,
})

function mountForm(
  ed: DrawerEditor<{ name: string }>,
  props: {
    readOnly?: boolean
    unavailable?: string
    ready?: boolean
    save?: Omit<SaveFlags, 'busy'>
    saveHint?: string
    savesUnchanged?: boolean
    submitLabel?: string
    onSubmit?: () => void
  } = {}
) {
  return mount(FormDrawer, {
    props: { title: 'Edit', closeTo: '/list', formId: 'f', editor: ed, ...props },
    slots: {
      default: '<template #default="{ detail }"><p id="body">{{ detail.name }}</p></template>',
    },
    attachTo: document.body,
    global: { plugins: [router] },
  })
}

const body = () => document.body
/** By Save, and by a submit event without it, as Enter can give. */
function trySubmit() {
  saveButton().click()
  body()
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { cancelable: true }))
}

describe('FormDrawer', () => {
  it('shows a loading status instead of the form', async () => {
    const wrapper = mountForm(editor({ loading: true, detail: null }))
    await flushPromises()
    expect(body().querySelector('[role=status]')?.textContent).toContain('Loading')
    expect(body().querySelector('form')).toBeNull()
    expect(body().querySelector('button[type=submit]')).toBeNull()
    wrapper.unmount()
  })

  it.each([null, { name: 'WAN' }])(
    'says in place of the form why the record did not load, also over an earlier one',
    async (detail) => {
      const { errors } = recordToasts()
      const loadError = failure(httpError(403), text('Could not load the thing.'))
      const wrapper = mountForm(editor({ loadError, detail }))
      await flushPromises()
      const notice = body().querySelector('.route-drawer .v-alert[role=alert]')!
      expect(notice.textContent).toContain('Could not load the thing. The API key lacks')
      expect(notice.querySelector('button')).toBeNull()
      expect(errors()).toEqual([])
      expect(body().querySelector('.v-skeleton-loader')).toBeNull()
      expect(body().querySelector('form')).toBeNull()
      expect(body().querySelector('button[type=submit]')).toBeNull()
      wrapper.unmount()
    }
  )

  it('says why there is nothing to edit in place of the form, without a toast', async () => {
    const { errors } = recordToasts()
    const wrapper = mountForm(editor({ detail: null }), { unavailable: 'Not found.' })
    await flushPromises()
    const notes = [...body().querySelectorAll('.route-drawer [role=status]')]
    expect(notes.map((n) => n.textContent).join()).toContain('Not found.')
    expect(body().querySelector('form')).toBeNull()
    expect(errors()).toEqual([])
    wrapper.unmount()
  })

  it('renders the form, passes detail to the slot and emits submit', async () => {
    const wrapper = mountForm(editor())
    await flushPromises()
    expect(body().querySelector('#body')?.textContent).toBe('WAN')
    expect(body().querySelector('button[type=submit]')?.getAttribute('form')).toBe('f')
    body()
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }))
    expect(wrapper.emitted('submit')).toHaveLength(1)
    wrapper.unmount()
  })

  it('shows no fields until the caller has their values', async () => {
    const wrapper = mountForm(editor(), { ready: false })
    await flushPromises()
    expect(body().querySelector('form')).not.toBeNull()
    expect(body().querySelector('#body')).toBeNull()
    wrapper.unmount()
  })

  it('does not submit while the form is not ready to be saved, and says why', async () => {
    const wrapper = mountForm(editor(), { save: { blocked: true }, saveHint: 'Fix the fields.' })
    await flushPromises()
    expect(isHeld()).toBe(true)
    expect(saveHint()).toBe('Fix the fields.')
    trySubmit()
    expect(wrapper.emitted('submit')).toBeUndefined()
    wrapper.unmount()
  })

  it('submits without edits only where it saves unchanged, whatever the button says', async () => {
    const wrapper = mountForm(editor(), { save: { clean: true }, submitLabel: 'Start' })
    await flushPromises()
    expect(saveButton().textContent?.trim()).toBe('Start')
    expect(isHeld()).toBe(true)
    trySubmit()
    expect(wrapper.emitted('submit')).toBeUndefined()

    await wrapper.setProps({ savesUnchanged: true })
    expect(isHeld()).toBe(false)
    trySubmit()
    expect(wrapper.emitted('submit')).toHaveLength(2)
    // The other states hold it all the same.
    await wrapper.setProps({ save: { clean: true, invalid: true } })
    trySubmit()
    await wrapper.setProps({ save: { clean: true, verifying: true } })
    trySubmit()
    expect(wrapper.emitted('submit')).toHaveLength(2)
    wrapper.unmount()
  })

  it('emits submit only once the form has edits and the firewall has checked them', async () => {
    const wrapper = mountForm(editor(), { save: { clean: true } })
    await flushPromises()
    const save = body().querySelector<HTMLButtonElement>('button[type=submit]')!
    expect(save.textContent?.trim()).toBe('Save')
    expect(save.getAttribute('aria-disabled')).toBe('true')
    expect(save.disabled).toBe(false)
    trySubmit()

    await wrapper.setProps({ save: { verifying: true } })
    expect(save.textContent?.trim()).toBe('Verifying…')
    expect(save.getAttribute('aria-disabled')).toBe('true')
    expect(save.disabled).toBe(false)
    trySubmit()
    expect(wrapper.emitted('submit')).toBeUndefined()

    await wrapper.setProps({ save: {} })
    expect(save.textContent?.trim()).toBe('Save')
    expect(save.hasAttribute('aria-disabled')).toBe(false)
    save.click()
    expect(wrapper.emitted('submit')).toHaveLength(1)
    wrapper.unmount()
  })

  it('verifies an edit of an invalid form, then holds Save again if it still fails', async () => {
    const wrapper = mountForm(editor(), { save: { invalid: true } })
    await flushPromises()
    const save = saveButton()
    save.focus()
    expect(saveHint()).toBe(INVALID_HINT)

    // The failed check is about the values before the edit.
    await wrapper.setProps({ save: { invalid: true, verifying: true } })
    expect(save.textContent?.trim()).toBe('Verifying…')
    expect(isHeld()).toBe(false)
    expect(saveHint()).toBe('')
    trySubmit()

    await wrapper.setProps({ save: { invalid: true } })
    expect(isHeld()).toBe(true)
    expect(saveHint()).toBe(INVALID_HINT)
    trySubmit()
    expect(wrapper.emitted('submit')).toBeUndefined()
    // The same button all along, so it keeps the focus.
    expect(saveButton()).toBe(save)
    expect(document.activeElement).toBe(save)
    wrapper.unmount()
  })

  it('shows the save error in the live region, and no summary of field messages', async () => {
    const wrapper = mountForm(editor({ saveError: [text('Server said no')] }))
    await flushPromises()
    const live = () => body().querySelector('form [role=alert]')?.textContent ?? ''
    expect(live()).toContain('Server said no')
    // Field messages show at their fields.
    await wrapper.setProps({ editor: editor({ validations: { name: 'bad' } }) })
    await vi.waitFor(() => expect(live().trim()).toBe(''))
    wrapper.unmount()
  })

  it('blocks Save while saving, without taking its focus', async () => {
    const wrapper = mountForm(editor())
    await flushPromises()
    const save = body().querySelector<HTMLElement>('button[type=submit]')!
    save.focus()
    save.click()
    expect(wrapper.emitted('submit')).toHaveLength(1)
    await wrapper.setProps({ editor: editor({ saving: true }) })
    expect(save.textContent).toContain('Saving…')
    expect(save.getAttribute('aria-disabled')).toBe('true')
    // Cancel and the close button wait for the save.
    const others = [...body().querySelectorAll<HTMLButtonElement>('button')].filter((button) =>
      ['Cancel', 'Close'].includes(button.textContent?.trim() || button.ariaLabel || '')
    )
    expect(others.map((button) => button.disabled)).toEqual([true, true])
    // A native `disabled` takes the focus away in a browser; jsdom leaves it.
    expect(save.hasAttribute('disabled')).toBe(false)
    expect(document.activeElement).toBe(save)
    save.click()
    // As Enter in a field does.
    body().querySelector('form')!.requestSubmit()
    expect(wrapper.emitted('submit')).toHaveLength(1)

    await wrapper.setProps({ editor: editor({ saveError: [text('Server said no')] }) })
    expect(save.hasAttribute('aria-disabled')).toBe(false)
    save.click()
    expect(wrapper.emitted('submit')).toHaveLength(2)
    wrapper.unmount()
  })

  it('has only Close when it is read-only', async () => {
    const wrapper = mountForm(editor(), { readOnly: true })
    await flushPromises()
    const labels = () =>
      [...body().querySelectorAll('.route-drawer button')].map((b) => b.textContent?.trim())
    expect(labels()).not.toContain('Cancel')
    expect(body().querySelector('button[type=submit]')).toBeNull()
    // Without a submit button, Enter in the only text field still submits.
    body()
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }))
    expect(wrapper.emitted('submit')).toBeUndefined()

    const buttons = [...body().querySelectorAll<HTMLElement>('.route-drawer button')]
    const close = buttons.find((b) => b.textContent?.trim() === 'Close')!
    close.focus()
    // Whether the record is read-only can be known only once it has loaded.
    await wrapper.setProps({ readOnly: false })
    expect(labels()).toContain('Save')
    expect(document.activeElement).toBe(close)
    expect(close.textContent).toContain('Cancel')
    await wrapper.setProps({ readOnly: true })
    close.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/list')
    wrapper.unmount()
  })

  it('Cancel navigates to closeTo', async () => {
    const wrapper = mountForm(editor())
    await flushPromises()
    const cancel = [...body().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Cancel'
    )!
    cancel.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/list')
    wrapper.unmount()
  })
})

describe('FormDrawer after a save', () => {
  /** The elements scrolled into view. jsdom has no scrollIntoView. */
  let scrolled: Element[]
  beforeEach(() => {
    scrolled = []
    Element.prototype.scrollIntoView = function () {
      scrolled.push(this)
    }
  })
  afterEach(() => void Reflect.deleteProperty(Element.prototype, 'scrollIntoView'))

  const rejected = { name: 'bad' }
  const form = () => body().querySelector('form')!
  const pressSave = () => body().querySelector<HTMLElement>('button[type=submit]')!.click()

  it('scrolls to the error of a failed save, and keeps the focus', async () => {
    const wrapper = mountForm(editor())
    await flushPromises()
    const save = body().querySelector<HTMLElement>('button[type=submit]')!
    save.focus()
    for (let failures = 1; failures <= 2; failures++) {
      await wrapper.setProps({ editor: editor({ saving: true }) })
      expect(scrolled).toHaveLength(failures - 1)
      await wrapper.setProps({ editor: editor({ saveError: [text('Server said no')] }) })
      expect(scrolled).toHaveLength(failures)
      expect(scrolled.slice(-1)[0]).toBe(form())
    }
    expect(document.activeElement).toBe(save)
    wrapper.unmount()
  })

  it('does not scroll for field messages, on loading or after an accepted save', async () => {
    const record = reactive(editor())
    const onSubmit = vi.fn(() => (record.validations = rejected))
    const wrapper = mountForm(record, { onSubmit })
    await flushPromises()
    // Refused without asking the firewall.
    pressSave()
    await flushPromises()
    await wrapper.setProps({ editor: editor({ saving: true }) })
    await wrapper.setProps({ editor: editor({ validations: rejected }) })
    await wrapper.setProps({ editor: editor({ loading: true, detail: null }) })
    await wrapper.setProps({ editor: editor({ saving: true }) })
    await wrapper.setProps({ editor: editor() })
    await flushPromises()
    expect(scrolled).toEqual([])
    wrapper.unmount()
  })
})

describe('FormDrawer while a check fails', () => {
  const required = 'Enter a value.'
  const onSubmit = vi.fn()

  /** The drawer of a record with three required fields, the last in an Advanced panel. */
  async function mountChecked(saved: ModelValues) {
    onSubmit.mockReset()
    const Drawer = defineComponent({
      // A generic component is not assignable to Component.
      components: { FormDrawer: FormDrawer as unknown as Component, AdvancedPanel, TextField },
      setup() {
        const values = ref<ModelValues | null>({ ...saved })
        const keys = ['name', 'host', 'mtu']
        const checks = useFormChecks<ModelValues>({
          values,
          saved,
          validator: modelValidator(
            keys.map((key) => ({ key, kind: 'text' as const })),
            Object.fromEntries(keys.map((key) => [key, { required: true }]))
          ),
          verify: () => undefined,
          validations: ref({}),
        })
        const panel = computed(() =>
          panelState(['mtu'], { values: values.value!, ...checks.holding.value }, () => false)
        )
        const save = computed(() => ({ invalid: checks.invalid.value }))
        return { editor: editor(), values, panel, save, onSubmit }
      },
      template: `
        <FormDrawer title="Edit" close-to="/list" form-id="f" :editor="editor" :save="save" @submit="onSubmit">
          <TextField id="name" v-model="values.name" name="name" label="Name" />
          <TextField id="host" v-model="values.host" name="host" label="Host" />
          <AdvancedPanel v-bind="panel">
            <TextField id="mtu" v-model="values.mtu" name="mtu" label="MTU" />
          </AdvancedPanel>
        </FormDrawer>`,
    })
    const wrapper = mount(Drawer, { attachTo: document.body, global: { plugins: [router] } })
    await flushPromises()
    onTestFinished(() => wrapper.unmount())
  }
  const messages = () =>
    ['name', 'host', 'mtu'].map((id) => document.getElementById(`${id}-error`)?.textContent?.trim())

  it.each<[string, () => void]>([
    ['Save', () => saveButton().click()],
    ['Enter in a field', () => body().querySelector('form')!.requestSubmit()],
  ])('shows every message and goes to the first field on %s, without saving', async (_, press) => {
    await mountChecked({ name: 'lan', host: '', mtu: '' })
    expect(messages()).toEqual(['', '', ''])
    saveButton().focus()
    press()
    await flushPromises()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(messages()).toEqual(['', required, required])
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('host'))
    // It still does not save, and says so.
    expect(isHeld()).toBe(true)
    expect(saveHint()).toBe(INVALID_HINT)
  })

  it('goes to a field in an Advanced panel, which is open', async () => {
    await mountChecked({ name: 'lan', host: 'h', mtu: '' })
    saveButton().click()
    await flushPromises()
    const field = document.getElementById('mtu')!
    expect(isOpen(panelOf(field))).toBe(true)
    await vi.waitFor(() => expect(document.activeElement).toBe(field))
  })
})

describe('RemoveButton', () => {
  it('shows the trigger label and asks for confirmation naming the record', async () => {
    const wrapper = mount(RemoveButton, {
      props: {
        title: 'Remove WAN_GW?',
        message: 'Are you sure you want to remove WAN_GW?',
        label: 'Remove gateway',
      },
      attachTo: document.body,
    })
    const trigger = wrapper.find('button')
    expect(trigger.text()).toBe('Remove gateway')
    await trigger.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Remove WAN_GW?')
    const proceed = [...document.body.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Proceed'
    )!
    proceed.click()
    await flushPromises()
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    wrapper.unmount()
  })
})
