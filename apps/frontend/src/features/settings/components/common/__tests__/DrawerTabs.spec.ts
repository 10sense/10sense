import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, type Component, type PropType } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import { text } from '@shared/i18n/message'
import DetailForm from '@/features/app/components/DetailForm.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import type { DetailFormEditor } from '@/features/app/components/detailForm'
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

const labels: Record<string, string> = {
  name: 'Username',
  keys: 'Authorized keys',
  groups: 'Groups',
}

/** A tabbed drawer, as a feature view composes it. */
const Drawer = defineComponent({
  // A generic component is not assignable to Component.
  components: {
    DetailForm: DetailForm as unknown as Component,
    DrawerTabs,
    MultiSelectField,
    TextField,
  },
  props: {
    errors: { type: Object, default: () => ({}) },
    saveError: { type: Array as PropType<DetailFormEditor['saveError']>, default: null },
    saving: { type: Boolean, default: false },
    groups: { type: Array, default: () => ['admins', 'ops'] },
  },
  setup: (props) => ({
    label: (field: string) => labels[field] ?? field,
    tabs: [
      { id: 'basic', title: 'Basic', fields: ['name', 'groups'] },
      { id: 'ssh', title: 'SSH', fields: ['keys'] },
      { id: 'api', title: 'API', fields: [] },
    ],
    editor: (): DetailFormEditor => ({
      detail: {},
      loading: false,
      loadError: null,
      validations: props.errors,
      saving: props.saving,
      saveError: props.saveError,
    }),
  }),
  template: `
    <DetailForm title="root" close-to="/list" form-id="f" :editor="editor()" :errors="{}">
      <DrawerTabs id-prefix="user" :tabs="tabs" :errors="errors" :field-label="label">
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
        <template #api>No keys</template>
      </DrawerTabs>
    </DetailForm>`,
})

async function mountDrawer(props: Record<string, unknown> = {}) {
  const wrapper = mount(Drawer, {
    props,
    attachTo: document.body,
    global: { plugins: [router, createBootstrap()] },
  })
  await flushPromises()
  return wrapper
}

const all = (selector: string) => [...document.body.querySelectorAll<HTMLElement>(selector)]
const tab = (title: string) => all('[role=tab]').find((t) => t.textContent?.trim() === title)!
const panelOf = (title: string) =>
  document.getElementById(tab(title).getAttribute('aria-controls')!)!
const shownAlerts = () => all('.alert[role=alert]').filter((a) => a.style.display !== 'none')
const link = (label: string) => all('.alert a').find((a) => a.textContent?.trim() === label)!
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
    expect(panelOf('Basic').classList).toContain('active')
    expect(panelOf('SSH').classList).not.toContain('active')
  })

  it('follows the ARIA tabs keyboard pattern', async () => {
    await mountDrawer()
    expect(all('[role=tab]').map((t) => t.tabIndex)).toEqual([0, -1, -1])
    tab('Basic').focus()
    for (const [key, title] of [
      ['ArrowRight', 'SSH'],
      ['ArrowRight', 'API'],
      ['ArrowLeft', 'SSH'],
      ['Home', 'Basic'],
      ['End', 'API'],
    ] as const) {
      await press(key)
      expect(selected(), key).toEqual([title])
      expect(document.activeElement, key).toBe(tab(title))
    }
    expect(all('[role=tab]').map((t) => t.tabIndex)).toEqual([-1, -1, 0])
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

  it('shows no summary without errors', async () => {
    await mountDrawer()
    expect(shownAlerts()).toHaveLength(0)
  })

  it('announces one summary that names the tab and the field of each error', async () => {
    const wrapper = await mountDrawer()
    await wrapper.setProps({ errors: { keys: 'Not a key.', name: 'A name is required.' } })
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(1))
    // In the order of the tabs, not of the response.
    expect(all('.alert a').map((a) => a.textContent?.trim())).toEqual([
      'Basic: Username',
      'SSH: Authorized keys',
    ])
    const items = all('.alert li').map((li) => li.textContent)
    expect(items[0]).toContain('A name is required.')
    expect(items[1]).toContain('Not a key.')
    await wrapper.setProps({ errors: {} })
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(0))
  })

  it('still shows an error of a field that is on no tab', async () => {
    const wrapper = await mountDrawer()
    await wrapper.setProps({ errors: { expires: 'Not a date.' } })
    await vi.waitFor(() => expect(shownAlerts()[0]?.textContent).toContain('Not a date.'))
    expect(all('.alert a')).toHaveLength(0)
  })

  it('shows nothing for a field without a message', async () => {
    const wrapper = await mountDrawer()
    await wrapper.setProps({ errors: { name: '', expires: '' } })
    await flushPromises()
    expect(shownAlerts()).toHaveLength(0)
    await wrapper.setProps({ errors: { name: 'A name is required.', expires: '' } })
    await vi.waitFor(() => expect(all('.alert li')).toHaveLength(1))
  })

  it('leaves a general save error to DetailForm, without a second summary', async () => {
    const wrapper = await mountDrawer()
    await wrapper.setProps({ saveError: [text('Could not save the user.')] })
    await vi.waitFor(() => expect(shownAlerts()).toHaveLength(1))
    expect(shownAlerts()[0]!.textContent).toContain('Could not save the user.')
  })

  it('a link opens the tab, then focuses the field', async () => {
    await mountDrawer({ errors: { keys: 'Not a key.' } })
    const field = document.getElementById('user-keys')!
    let shownOnFocus: boolean | undefined
    field.addEventListener('focus', () => {
      shownOnFocus = panelOf('SSH').classList.contains('active')
    })
    link('SSH: Authorized keys').click()
    await flushPromises()
    expect(selected()).toEqual(['SSH'])
    expect(document.activeElement).toBe(field)
    // A browser cannot focus what is still hidden; jsdom can.
    expect(shownOnFocus).toBe(true)
    expect(router.currentRoute.value.fullPath).toBe('/list/edit')
  })

  it('a link to a field on the open tab focuses it, again and again', async () => {
    await mountDrawer({ errors: { name: 'A name is required.' } })
    for (let i = 0; i < 2; i++) {
      link('Basic: Username').click()
      await flushPromises()
      expect(document.activeElement?.id).toBe('user-name')
      tab('Basic').focus()
    }
  })

  it('a link to a multi-select field focuses its first checkbox, not its help button', async () => {
    await mountDrawer({ errors: { groups: 'No such group.' } })
    tab('API').click()
    await flushPromises()
    link('Basic: Groups').click()
    await flushPromises()
    expect(document.activeElement).toBe(document.querySelector('#user-groups input'))
  })

  it('a link to a closed multi-select field focuses the button that opens it', async () => {
    const groups = Array.from({ length: 16 }, (_, i) => `group ${i}`)
    await mountDrawer({ errors: { groups: 'No such group.' }, groups })
    const toggle = document.getElementById('user-groups-toggle')!
    link('Basic: Groups').click()
    await flushPromises()
    expect(document.activeElement).toBe(toggle)
    // Open, its filter is not what the user came for either.
    toggle.click()
    await flushPromises()
    link('Basic: Groups').click()
    await flushPromises()
    expect(document.activeElement).toBe(toggle)
  })
})
