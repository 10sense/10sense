import { computed, type Component } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, type Pinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { tileKey, type TileContext } from '../tile'

/**
 * One widget in a tile of its own, as DashboardTile renders it, with its first
 * load done. Charts are stubbed: jsdom has no canvas; a spec reads their config.
 */
export async function mountWidget(
  widget: Component,
  config: Record<string, unknown> = {},
  tile: Partial<TileContext> = {},
  pinia: Pinia = createPinia()
) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:any(.*)*', component: { render: () => null } }],
  })
  const context: TileContext = {
    title: computed(() => 'Widget'),
    linked: computed(() => false),
    link: computed(() => undefined),
    editing: computed(() => false),
    locked: computed(() => false),
    columns: computed(() => 2),
    width: computed(() => 300),
    multiple: computed(() => false),
    configurable: computed(() => false),
    configure: () => {},
    duplicate: () => {},
    remove: () => {},
    ...tile,
  }
  const wrapper = mount(widget, {
    props: { config },
    global: {
      plugins: [pinia, router],
      provide: { [tileKey as symbol]: context },
      stubs: { ChartView: true },
    },
  })
  await flushPromises()
  return wrapper
}
