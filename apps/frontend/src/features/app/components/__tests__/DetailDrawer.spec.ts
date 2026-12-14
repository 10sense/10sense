import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, ref, type Ref } from 'vue'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { createBootstrap } from 'bootstrap-vue-next'
import DetailDrawer from '../DetailDrawer.vue'

enableAutoUnmount(afterEach)

// Where the keyboard focus goes when the drawer closes, in a page laid out as
// the shell does it: the list in <main>, the drawer in a named view.

let router: Router
let rows: Ref<string[]>
/** Whether the page's heading can take the focus, as SettingsPage's can. */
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
    components: { DetailDrawer },
    setup: () => ({ save: () => router.push('/list') }),
    template: `
      <DetailDrawer title="Thing" close-to="/list">
        <input id="field" aria-label="Field" />
        <template #footer="{ close }">
          <button id="cancel" @click="close">Cancel</button>
          <button id="save" @click="save">Save</button>
        </template>
      </DetailDrawer>`,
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
    global: { plugins: [router, createBootstrap()] },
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

describe('DetailDrawer focus', () => {
  it.each(['#cancel', '#save', '.btn-close'])('goes back to the row after %s', async (button) => {
    await openFromRow('a')
    await click(button)
    expect(router.currentRoute.value.path).toBe('/list')
    expect(focused()).toBe(el('#row-a'))
  })

  it('goes back to the row after Escape', async () => {
    await openFromRow('a')
    el('#field').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/list')
    expect(focused()).toBe(el('#row-a'))
  })

  it('goes back to the last row when the open drawer went on to another record', async () => {
    await openFromRow('a')
    el('#row-b').focus()
    await router.push('/list/edit/b')
    await flushPromises()
    await click('#cancel')
    expect(router.currentRoute.value.path).toBe('/list')
    expect(focused()).toBe(el('#row-b'))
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
