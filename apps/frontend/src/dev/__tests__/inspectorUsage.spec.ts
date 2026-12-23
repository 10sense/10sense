import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { cloneVNode, defineComponent, h, type VNode } from 'vue'
import { findUsage, openUsages, type Inspector } from '../inspectorUsage'

enableAutoUnmount(afterEach)

const PAGE = 'src/features/firewall/View.vue'
const CARD = 'src/features/app/components/Card.vue'

/** What vite-plugin-vue-inspector does to the vnodes of a template. */
function at(place: string, vnode: VNode): VNode {
  vnode.props ??= {}
  Object.defineProperty(vnode.props, '__v_inspector', { value: place, enumerable: false })
  return vnode
}

const Card = defineComponent({
  __file: `/repo/${CARD}`,
  setup:
    (_, { slots }) =>
    () =>
      at(`${CARD}:1:1`, h('section', [at(`${CARD}:2:3`, h('h2', 'Title')), slots.default?.()])),
})

/** Clones its slot's content, as AsyncStateFeedback does. */
const Cloning = defineComponent({
  __file: '/repo/src/features/app/components/Cloning.vue',
  setup:
    (_, { slots }) =>
    () =>
      slots.default?.().map((node: VNode) => cloneVNode(node, { inert: true })),
})

const page = (render: () => VNode) =>
  mount(defineComponent({ __file: `/repo/${PAGE}`, setup: () => render }), {
    attachTo: document.body,
  })

const card = (slot?: () => VNode) => at(`${PAGE}:5:3`, h(Card, null, slot && { default: slot }))
const button = () => at(`${PAGE}:7:5`, h('button', 'Go'))

describe('findUsage', () => {
  it('opens the shared component where the page uses it', () => {
    const wrapper = page(() => h('main', [card(button)]))
    expect(findUsage(wrapper.get('h2').element)).toEqual({
      root: wrapper.get('section').element,
      place: `${PAGE}:5:3`,
    })
  })

  it('opens what the page puts into a slot at its own place', () => {
    const wrapper = page(() => h('main', [card(button)]))
    expect(findUsage(wrapper.get('button').element)?.place).toBe(`${PAGE}:7:5`)
  })

  it('opens the slot content of a cloned component, which has lost its place', () => {
    const wrapper = page(() => h('main', [h(Cloning, null, { default: () => [card(button)] })]))
    expect(findUsage(wrapper.get('h2').element)).toEqual({
      root: wrapper.get('section').element,
      place: `${PAGE}:7:5`,
    })
  })

  it('opens the file of a cloned component without slot content', () => {
    const wrapper = page(() => h('main', [h(Cloning, null, { default: () => [card()] })]))
    expect(findUsage(wrapper.get('h2').element)?.place).toBe(`/repo/${PAGE}:1:1`)
  })

  it('finds nothing outside the app', () => {
    expect(findUsage(document.createElement('div'))).toBeUndefined()
  })
})

describe('openUsages', () => {
  function setup() {
    const wrapper = page(() => h('main', [card(button)]))
    const title = wrapper.get('h2').element
    const own = {
      targetNode: title,
      params: { file: CARD, line: '2', column: '3', title: CARD },
    }
    const getTargetNode = vi.fn<NonNullable<Inspector['getTargetNode']>>(() => own)
    const inspector: Inspector = { getTargetNode }
    openUsages(inspector)
    const point = (init?: MouseEventInit) => {
      let target
      title.addEventListener('click', (event) => (target = inspector.getTargetNode?.(event)), {
        once: true,
      })
      title.dispatchEvent(new MouseEvent('click', init))
      return target
    }
    return { wrapper, own, getTargetNode, point }
  }

  it('points the inspector at the usage', () => {
    const { wrapper, point } = setup()
    expect(point()).toEqual({
      targetNode: wrapper.get('section').element,
      params: { file: PAGE, line: '5', column: '3', title: PAGE },
    })
  })

  it('leaves the shared component with Shift', () => {
    const { own, point } = setup()
    expect(point({ shiftKey: true })).toBe(own)
  })

  it('leaves what the inspector ignores', () => {
    const { getTargetNode, point } = setup()
    const nothing = { targetNode: null, params: null }
    getTargetNode.mockReturnValue(nothing)
    expect(point()).toBe(nothing)
  })

  it('warns when the inspector no longer has the method', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const inspector: Inspector = {}
    openUsages(inspector)
    expect(inspector.getTargetNode).toBeUndefined()
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})
