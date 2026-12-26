import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { computed, defineComponent, ref, type Ref } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { VNavigationDrawer } from 'vuetify/components'
import { useFormChecks } from '../../composables/useFormChecks'
import { answerLeave, installLeaveGuard, isAskingToLeave } from '../../leaveGuard'
import DiscardDialog from '../DiscardDialog.vue'
import RouteDrawer from '../RouteDrawer.vue'

enableAutoUnmount(afterEach)

// Where the keyboard focus goes when the drawer closes, in a page laid out as
// the shell does it: the list in <main>, the drawer in a named view.

let router: Router
let rows: Ref<string[]>
/** Whether the page's heading can take the focus, as PageFrame's can. */
let headingAttrs: Record<string, string>

beforeEach(() => {
  rows = ref(['a', 'b'])
  headingAttrs = { tabindex: '-1' }
  const List = defineComponent({
    setup: () => ({ rows, headingAttrs }),
    template: `
      <h1 v-bind="headingAttrs">Things</h1>
      <RouterLink v-for="r in rows" :id="'row-' + r" :key="r" :to="'/list/edit/' + r">{{ r }}</RouterLink>`,
  })
  const Other = { template: '<h1 id="other" tabindex="-1">Other</h1>' }
  const Drawer = defineComponent({
    components: { RouteDrawer },
    setup: () => ({ save: () => router.push('/list') }),
    template: `
      <RouteDrawer title="Thing" close-to="/list">
        <input id="field" aria-label="Field" />
        <template #footer="{ close }">
          <button id="cancel" @click="close">Cancel</button>
          <button id="save" @click="save">Save</button>
        </template>
      </RouteDrawer>`,
  })
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/list', component: List },
      { path: '/list/edit/:id', components: { default: List, detail: Drawer } },
      { path: '/other', component: Other },
    ],
  })
})

const App = defineComponent({
  components: { RouterView },
  template: `
    <a id="nav" href="#">Elsewhere</a>
    <main tabindex="-1"><RouterView /></main>
    <RouterView name="detail" />`,
})

async function mountAt(path: string) {
  await router.push(path)
  mount(App, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
}

function el(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`No ${selector}`)
  return found
}

/** Opens the drawer from its row, as the keyboard does, and puts the focus in it. */
async function openFromRow(id: string) {
  await mountAt('/list')
  el(`#row-${id}`).focus()
  await router.push(`/list/edit/${id}`)
  await flushPromises()
  el('#field').focus()
}

async function click(selector: string) {
  el(selector).focus()
  el(selector).click()
  await flushPromises()
}

const focused = () => document.activeElement

describe('RouteDrawer focus', () => {
  it.each(['#cancel', '#save', 'button[aria-label="Close"]'])(
    'goes back to the row after %s',
    async (button) => {
      await openFromRow('a')
      await click(button)
      expect(router.currentRoute.value.path).toBe('/list')
      expect(focused()).toBe(el('#row-a'))
    }
  )

  it('goes back to the row after Escape', async () => {
    await openFromRow('a')
    el('#field').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/list')
    expect(focused()).toBe(el('#row-a'))
  })

  it('goes back to the first row when the drawer itself went on to another record', async () => {
    await openFromRow('a')
    await router.push('/list/edit/b')
    await flushPromises()
    await click('#cancel')
    expect(focused()).toBe(el('#row-a'))
  })

  it('goes to the heading when the row is gone, as after a removal', async () => {
    await openFromRow('a')
    rows.value = ['b']
    await click('#save')
    expect(focused()).toBe(el('h1'))
  })

  it('goes to main when the heading cannot take it', async () => {
    headingAttrs = {}
    await openFromRow('a')
    rows.value = ['b']
    await click('#save')
    expect(focused()).toBe(el('main'))
  })

  it.each(['#cancel', '#save'])(
    'goes to the heading after %s in a drawer opened by its URL',
    async (button) => {
      await mountAt('/list/edit/a')
      await click(button)
      expect(focused()).toBe(el('h1'))
    }
  )

  it('goes to the new page when the drawer is left by a navigation', async () => {
    await openFromRow('a')
    await router.push('/other')
    await flushPromises()
    expect(focused()).toBe(el('#other'))
  })

  it('stays where the user put it', async () => {
    await openFromRow('a')
    el('#nav').focus()
    await router.push('/list')
    await flushPromises()
    expect(focused()).toBe(el('#nav'))
  })

  it('is not trapped', async () => {
    await openFromRow('a')
    el('#nav').focus()
    await flushPromises()
    expect(focused()).toBe(el('#nav'))
  })
})

describe('RouteDrawer with unsaved edits', () => {
  /** The value of the drawer's field; it opens as `saved`. */
  let value: Ref<string>
  /** The drawer's form is being saved. */
  let saving: Ref<boolean>
  let app: ReturnType<typeof mount>

  beforeEach(async () => {
    value = ref('saved')
    saving = ref(false)
    const Drawer = defineComponent({
      components: { RouteDrawer },
      setup() {
        useFormChecks({
          values: computed(() => ({ field: value.value })),
          saved: { field: 'saved' },
          validator: null,
          verify: () => undefined,
          validations: ref({}),
        })
        return { value, saving }
      },
      template: `
        <RouteDrawer title="Thing" close-to="/list" :saving="saving">
          <input id="field" v-model="value" aria-label="Field" />
          <template #footer="{ close, cancel }">
            <button id="done" @click="close">Close</button>
            <button id="cancel" @click="cancel">Cancel</button>
          </template>
        </RouteDrawer>`,
    })
    const List = {
      template:
        '<h1 tabindex="-1">Things</h1><RouterLink id="row-a" to="/list/edit/a">a</RouterLink>',
    }
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/list', component: List },
        { path: '/list/edit/:id', components: { default: List, detail: Drawer } },
        { path: '/other', component: { template: '<h1 id="other" tabindex="-1">Other</h1>' } },
      ],
    })
    installLeaveGuard(router)
    await router.push('/list')
    const Shell = defineComponent({
      components: { App, DiscardDialog },
      template: '<App /><DiscardDialog />',
    })
    app = mount(Shell, { attachTo: document.body, global: { plugins: [router] } })
    el('#row-a').focus()
    await router.push('/list/edit/a')
    await flushPromises()
    el('#field').focus()
  })
  afterEach(() => answerLeave(false))

  const edit = async () => {
    value.value = 'edited'
    await flushPromises()
  }
  const answer = async (label: string) => {
    const button = [...document.querySelectorAll<HTMLElement>('.v-dialog button')].find(
      (b) => b.textContent?.trim() === label
    )!
    button.focus()
    button.click()
    await flushPromises()
  }
  const escape = async () => {
    el('#field').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
  }
  const path = () => router.currentRoute.value.path

  const ways: [string, () => Promise<unknown>][] = [
    ['the close button', () => click('button[aria-label="Close"]')],
    ['a footer Close', () => click('#done')],
    ['Escape', escape],
    [
      // The layout stub has no scrim: this is what a click on it emits.
      'a click beside it',
      async () => {
        app.findComponent(VNavigationDrawer).vm.$emit('update:modelValue', false)
        await flushPromises()
      },
    ],
    [
      'a navigation elsewhere',
      async () => {
        void router.push('/list/edit/b')
        await flushPromises()
      },
    ],
  ]

  it.each(ways)('asks on %s, and keeps the edits and the focus', async (_, leave) => {
    await edit()
    await leave()
    expect(isAskingToLeave.value).toBe(true)
    await answer('Keep editing')
    expect(path()).toBe('/list/edit/a')
    expect((el('#field') as HTMLInputElement).value).toBe('edited')
    expect(el('.route-drawer').contains(focused())).toBe(true)
  })

  it.each(ways.slice(0, 4))('closes on %s without edits', async (_, leave) => {
    await leave()
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/list')
  })

  it('gives the focus back to what had it', async () => {
    await edit()
    await escape()
    await answer('Keep editing')
    expect(focused()).toBe(el('#field'))
  })

  it('gives the focus to its title when nothing had it', async () => {
    await edit()
    el('#field').blur()
    void router.push('/other')
    await flushPromises()
    await answer('Keep editing')
    expect(focused()).toBe(el('.route-drawer h2'))
  })

  it('discards, and the focus goes back to the row', async () => {
    await edit()
    await escape()
    await answer('Discard')
    expect(path()).toBe('/list')
    expect(focused()).toBe(el('#row-a'))
  })

  it.each([...ways.slice(0, 4), ['Cancel', () => click('#cancel')] as const])(
    'waits for a save on %s: neither asks nor closes',
    async (_, leave) => {
      await edit()
      saving.value = true
      await flushPromises()
      await leave()
      expect(isAskingToLeave.value).toBe(false)
      expect(path()).toBe('/list/edit/a')
      expect((el('#field') as HTMLInputElement).value).toBe('edited')
    }
  )

  it('waits for a save when the user goes elsewhere: the edits stay if it is refused', async () => {
    await edit()
    saving.value = true
    await flushPromises()
    await router.push('/other')
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/list/edit/a')
    expect((el('#field') as HTMLInputElement).value).toBe('edited')
  })

  it('does not ask on Cancel', async () => {
    await edit()
    await click('#cancel')
    expect(isAskingToLeave.value).toBe(false)
    expect(path()).toBe('/list')
    expect(focused()).toBe(el('#row-a'))
  })

  it('an Escape that comes before the dialog has the focus does not close it', async () => {
    await edit()
    void router.push('/other')
    await flushPromises()
    await escape()
    expect(path()).toBe('/list/edit/a')
    expect(isAskingToLeave.value).toBe(false)
  })
})
