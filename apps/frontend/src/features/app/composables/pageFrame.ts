import { h, type Component, type FunctionalComponent, type InjectionKey } from 'vue'
import type { RouteRecordMultipleViews, RouteRecordRaw } from 'vue-router'

/**
 * What a page frame that stays mounted from tab to tab (a parent route, see
 * `PageFrame`) offers the tab inside it.
 */
export interface PageFrameContext {
  /** The page's heading: where the focus goes when what had it is gone. */
  heading(): HTMLElement | null
}

export const pageFrameKey: InjectionKey<PageFrameContext> = Symbol('pageFrame')

/**
 * The route component of one page's frame (lazy), e.g. `ServiceFrame` for
 * `{ page: 'unbound' }`. Each page gets a component of its own: the router
 * would otherwise patch one page's frame into the next (same component, new
 * props), keeping what the frame set up for the first page.
 */
export function framePerPage(
  load: () => Promise<{ default: Component }>,
  props: Record<string, unknown>
): () => Promise<Component> {
  return async () => {
    const { default: Frame } = await load()
    const Page: FunctionalComponent = () => h(Frame, props)
    Page.displayName = `${Frame.name ?? 'Frame'}(${Object.values(props).join(',')})`
    return Page
  }
}

type RouteView = NonNullable<RouteRecordMultipleViews['components']>[string]

/**
 * A tab's routes (the tab and its drawers) with the tab's buttons: the view
 * `actions`, which the page's frame shows next to its tabs. Tabs that show
 * the same buttons share one component, which stays mounted between them.
 */
export function withActions(actions: RouteView, routes: RouteRecordRaw[]): RouteRecordRaw[] {
  return routes.map((route) => {
    if (!route.components) throw new Error(`${route.path}: a tab names its views`)
    return { ...route, components: { ...route.components, actions } } as RouteRecordRaw
  })
}
