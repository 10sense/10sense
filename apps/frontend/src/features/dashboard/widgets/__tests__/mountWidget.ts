import { computed, type Component } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { tileKey, type TileContext } from '../tile'

/** One widget in a tile of its own, as DashboardTile renders it, with its first load done. */
export async function mountWidget(
  widget: Component,
  config: Record<string, unknown> = {},
  tile: Partial<TileContext> = {}
) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
  })
  const context: TileContext = {
    title: computed(() => 'Widget'),
    link: computed(() => undefined),
    editing: computed(() => false),
    multiple: computed(() => false),
    configurable: computed(() => false),
    configure: () => {},
    duplicate: () => {},
    remove: () => {},
    ...tile,
  }
  const wrapper = mount(widget, {
    props: { config },
    global: { plugins: [createPinia(), router], provide: { [tileKey as symbol]: context } },
  })
  await flushPromises()
  return wrapper
}
