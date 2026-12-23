import type { ComponentInternalInstance, VNode } from 'vue'

/**
 * Makes the Vue inspector (the devtools toolbar's "select component") open where a
 * page uses a shared component, not the shared component's own template: a click on a
 * card's title opens the view with the card. Shift+click opens the shared component,
 * which is what the inspector does by itself.
 *
 * Only the dev server loads this file (vite.inspector.ts).
 *
 * Neither Vue nor the inspector has a hook for it, so this replaces a method of the
 * inspector's overlay and reads what vite-plugin-vue-inspector and Vue's dev build
 * leave on the page: `__v_inspector`, the `file:line:column` of a vnode in the template
 * that made it, and `vnode.ctx`, the component with that template.
 */

/** Components used all over the app: a click passes over them to the page. */
const SHARED = '/src/features/app/components/'

interface InspectorTarget {
  targetNode: Element | null
  params: { file: string; line: string; column: string; title: string } | null
}

/** The part of the inspector's overlay (its `Overlay.vue`) used here. */
export interface Inspector {
  getTargetNode?: (event: MouseEvent) => InspectorTarget
}

// `ctx` is internal to Vue, so its types leave it out.
type OwnedVNode = VNode & { ctx: ComponentInternalInstance | null }

const placeOf = (vnode: VNode): string | undefined => vnode.props?.__v_inspector

/** Vuetify's components have no `__file`. */
function isPage(
  component: ComponentInternalInstance | null
): component is ComponentInternalInstance {
  const file = component?.type.__file
  return file !== undefined && !file.includes(SHARED)
}

/** The element's vnode, that of the component whose template it is in, and so on up. */
function owners(element: Element): OwnedVNode[] {
  let from: (Element & { __vnode?: OwnedVNode }) | null = element
  while (from && !from.__vnode) from = from.parentElement
  const chain: OwnedVNode[] = []
  for (let vnode = from?.__vnode; vnode; vnode = vnode.ctx?.vnode as OwnedVNode | undefined) {
    chain.push(vnode)
  }
  return chain
}

/** The root element of `vnode` around `element`. A component can have several roots. */
function rootAround(vnode: VNode, element: Element): Element {
  const parent = vnode.el?.parentNode
  let root: Element | null = element
  while (root && root.parentNode !== parent) root = root.parentElement
  return root ?? element
}

/** Where the page's template has the component around `element`, as `file:line:column`. */
export function findUsage(element: Element): { root: Element; place: string } | undefined {
  const vnode = owners(element).find(({ ctx }) => isPage(ctx))
  if (!vnode?.ctx) return undefined
  const { ctx } = vnode
  const root = rootAround(vnode, element)
  let place = placeOf(vnode)
  if (!place) {
    // Vue's cloneVNode (e.g. in AsyncStateFeedback) drops the place. What the same
    // template puts into the component's slots still has one, a few lines further down.
    for (const child of root.querySelectorAll('*')) {
      const inner = owners(child).find((owner) => owner.ctx === ctx && placeOf(owner))
      if (!inner) continue
      place = placeOf(inner)
      break
    }
  }
  return { root, place: place ?? `${ctx.type.__file}:1:1` }
}

export function openUsages(inspector: Inspector) {
  const original = inspector.getTargetNode
  if (typeof original !== 'function') {
    console.warn('[inspectorUsage] The Vue inspector has changed: it opens shared components only.')
    return
  }
  inspector.getTargetNode = (event) => {
    const target = original(event)
    // Without `params` the inspector has nothing to open there, e.g. on its own toolbar.
    if (event.shiftKey || !target.params || !(event.target instanceof Element)) return target
    const usage = findUsage(event.target)
    const match = usage?.place.match(/^(.+):(\d+):(\d+)$/)
    if (!usage || !match) return target
    const [, file = '', line = '', column = ''] = match
    return { targetNode: usage.root, params: { file, line, column, title: file } }
  }
}
