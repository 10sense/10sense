import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, type Component, type PropType } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import AdvancedPanel from '@/features/app/components/form/AdvancedPanel.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import type { DrawerEditor } from '@/features/app/components/editorDrawer'
import type { SaveFlags } from '@/features/app/components/saveState'
import { saveButton } from '@/tests/saveButton'
import DrawerTabs from '../DrawerTabs.vue'

enableAutoUnmount(afterEach)

let router: Router
beforeEach(async () => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/list/edit')
})

/** A tabbed drawer, as a feature view composes it. */
const Drawer = defineComponent({
  // A generic component is not assignable to Component.
  components: {
    AdvancedPanel,
    FormDrawer: FormDrawer as unknown as Component,
    DrawerTabs,
    MultiSelectField,
    TextField,
  },
  props: {
    errors: { type: Object, default: () => ({}) },
    saveError: { type: Array as PropType<DrawerEditor['saveError']>, default: null },
    saving: { type: Boolean, default: false },
    save: { type: Object as PropType<SaveFlags>, default: () => ({}) },
    invalid: { type: Array as PropType<string[]>, default: () => [] },
    groups: { type: Array, default: () => ['admins', 'ops'] },
    tabs: {
      type: Array,
      default: () => [
        { id: 'basic', title: 'Basic' },
        { id: 'ssh', title: 'SSH' },
        { id: 'api', title: 'API' },
      ],
    },
  },
  setup: (props) => {
    const editor = (): DrawerEditor => ({
      detail: {},
      loading: false,
      loadError: null,
      validations: props.errors,
      saving: props.saving,
      saveError: props.saveError,
    })
    return { editor }
  },
  template: `
    <FormDrawer title="root" close-to="/list" form-id="f" :editor="editor()" :save="save">
      <TextField id="user-realm" model-value="" label="Realm" :error="errors.realm" />
      <DrawerTabs id-prefix="user" :tabs="tabs" :invalid="invalid">
        <template #basic>
          <TextField id="user-name" model-value="" label="Username" :error="errors.name" />
          <MultiSelectField
            id="user-groups"
            label="Groups"
            help="The groups of this user."
            :options="groups.map((value) => ({ value, label: value }))"
            :model-value="[]"
            :error="errors.groups"
          />
        </template>
        <template #ssh>
          <TextField id="user-keys" model-value="" label="Authorized keys" :error="errors.keys" />
        </template>
        <template #api>
          No keys
          <AdvancedPanel :attention="!!errors.scope">
            <TextField id="user-scope" model-value="" label="Scope" :error="errors.scope" />
          </AdvancedPanel>
        </template>
      </DrawerTabs>
    </FormDrawer>`,
})

async function mountDrawer(props: Record<string, unknown> = {}) {
  const wrapper = mount(Drawer, {
    props,
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
const tab = (title: string) => all('[role=tab]').find((t) => t.textContent?.trim() === title)!
const panelOf = (title: string) =>
  document.getElementById(tab(title).getAttribute('aria-controls')!)!
const selected = () => all('[role=tab][aria-selected=true]').map((t) => t.textContent?.trim())

async function press(key: string) {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  )
  await flushPromises()
}

describe('DrawerTabs', () => {
  it('ties each tab to its panel and opens the first', async () => {
    await mountDrawer()
    expect(all('[role=tablist]')).toHaveLength(1)
    expect(all('[role=tab]').map((t) => t.textContent?.trim())).toEqual(['Basic', 'SSH', 'API'])
    for (const title of ['Basic', 'SSH', 'API']) {
      expect(panelOf(title).getAttribute('role')).toBe('tabpanel')
      expect(panelOf(title).getAttribute('aria-labelledby')).toBe(tab(title).id)
    }
    expect(selected()).toEqual(['Basic'])
    expect(panelOf('Basic').classList).toContain('v-window-item--active')
    expect(panelOf('SSH').classList).not.toContain('v-window-item--active')
  })

  it('follows the ARIA tabs keyboard pattern, with manual activation', async () => {
    await mountDrawer()
    expect(all('[role=tab]').map((t) => t.tabIndex)).toEqual([0, -1, -1])
    tab('Basic').focus()
    for (const [key, title] of [
      ['ArrowRight', 'SSH'],
      ['ArrowRight', 'API'],
      ['ArrowRight', 'Basic'],
      ['ArrowLeft', 'API'],
      ['Home', 'Basic'],
      ['End', 'API'],
    ] as const) {
      await press(key)
      expect(document.activeElement, key).toBe(tab(title))
    }
    expect(selected()).toEqual(['Basic'])
    tab('API').click()
    await flushPromises()
    expect(selected()).toEqual(['API'])
    expect(all('[role=tab]').map((t) => t.tabIndex)).toEqual([-1, -1, 0])
  })

  it('opens the first tab when the open one goes', async () => {
    const wrapper = await mountDrawer()
    tab('SSH').click()
    await flushPromises()
    await wrapper.setProps({
      tabs: [
        { id: 'basic', title: 'Basic' },
        { id: 'api', title: 'API' },
      ],
    })
    await flushPromises()
    expect(selected()).toEqual(['Basic'])
    expect(panelOf('Basic').classList).toContain('v-window-item--active')
  })

  it('keeps what was typed on a tab that is not shown', async () => {
    await mountDrawer()
    const name = document.querySelector<HTMLInputElement>('#user-name')!
    name.value = 'peter'
    tab('SSH').click()
    await flushPromises()
    expect(document.querySelector('#user-name')).toBe(name)
    expect(name.value).toBe('peter')
  })

  it("shows a field's message at the field, also on a tab that is not shown", async () => {
    await mountDrawer({ errors: { keys: 'Not a key.' } })
    expect(panelOf('SSH').classList).not.toContain('v-window-item--active')
    expect(panelOf('SSH').textContent).toContain('Not a key.')
    expect(all('[role=alert]')).toHaveLength(0)
  })

  it('opens the first tab with a field to correct on an attempt to save, and goes to the field', async () => {
    const wrapper = await mountDrawer({
      errors: { keys: 'Not a key.' },
      // As a form lists them: in the order of its messages.
      invalid: ['api', 'ssh'],
      save: { invalid: true },
    })
    // A message alone opens nothing.
    expect(selected()).toEqual(['Basic'])
    saveButton().click()
    await flushPromises()
    expect(selected()).toEqual([expect.stringMatching(/^SSH/)])
    // Not before the tab's window has put the scroll position back.
    expect(document.activeElement?.id).not.toBe('user-keys')
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('user-keys'))

    // Nor does one that comes later, after the attempt.
    await wrapper.setProps({ errors: { name: 'Taken.' }, invalid: ['basic'] })
    await flushPromises()
    expect(selected()).toEqual([expect.stringMatching(/^SSH/)])
    saveButton().click()
    await flushPromises()
    expect(selected()).toEqual([expect.stringMatching(/^Basic/)])
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('user-name'))
  })

  it('changes no tab when the first field to correct is above them', async () => {
    await mountDrawer({
      errors: { realm: 'Choose one.', keys: 'Not a key.' },
      invalid: ['ssh'],
      save: { invalid: true },
    })
    saveButton().click()
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('user-realm'))
    expect(selected()).toEqual(['Basic'])
  })

  it('opens the tab of a field in a closed panel, which opens too', async () => {
    const wrapper = await mountDrawer({ save: { invalid: true } })
    const panel = () => panelOf('API').querySelector('.v-expansion-panel')!.classList
    expect(panel()).not.toContain('v-expansion-panel--active')
    await wrapper.setProps({ errors: { scope: 'Not a scope.' } })
    expect(selected()).toEqual(['Basic'])
    saveButton().click()
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('user-scope'))
    expect(selected()).toEqual(['API'])
    expect(panel()).toContain('v-expansion-panel--active')
  })
})
