<script lang="ts">
import {
  Comment,
  Fragment,
  Text,
  cloneVNode,
  computed,
  defineComponent,
  h,
  isVNode,
  type PropType,
  type SlotsType,
  type VNode,
} from 'vue'
import { useLoadState } from '@/features/app/composables/useLoadState'
import PlaceholderCard from './PlaceholderCard.vue'

/** Gives each element or component of the slot's output, through fragments, `props`. */
function withProps(nodes: VNode[], props: Record<string, unknown>): VNode[] {
  return nodes.map((node) => {
    if (node.type === Comment || node.type === Text) return node
    if (node.type === Fragment && Array.isArray(node.children)) {
      return h(
        Fragment,
        { key: node.key ?? undefined },
        withProps(node.children.filter(isVNode), props)
      )
    }
    return cloneVNode(node, props, true)
  })
}

/**
 * The feedback of a card or widget while its data loads or changes, without
 * rebuilding it:
 * - before there is any data: the `placeholder` slot (a placeholder card);
 * - with data: the content, which stays rendered and only fades while it
 *   reloads or is `busy` (e.g. saving), with the keyboard kept out;
 * - loaded without data: the `empty` slot, or the content when there is none;
 * - not loaded, and without data: nothing. What reports the failure says why.
 *
 * It renders no element of its own: the fade (`.reloading`, `inert`,
 * `aria-busy`) goes on the content's own root elements. A render function,
 * as a template cannot add attributes to what a slot renders. Wrap single
 * cards, never a whole page: only what changes fades.
 */
export default defineComponent({
  name: 'AsyncStateFeedback',
  props: {
    /** The data is being (re)loaded. */
    loading: { type: Boolean, required: true },
    /** There is data to show. */
    hasData: { type: Boolean, required: true },
    /** Something else changes the data, e.g. a save or an action. */
    busy: { type: Boolean as PropType<boolean>, default: false },
    /** The load failed; by default, whether the tab's did (`useLoadFailed`). */
    failed: { type: Boolean as PropType<boolean | undefined>, default: undefined },
  },
  slots: Object as SlotsType<{
    /** The card or widget. */
    default: () => VNode[]
    /** Until the first data arrives; a placeholder card by default. */
    placeholder?: () => VNode[]
    /** Loaded, but nothing to show. */
    empty?: () => VNode[]
  }>,
  setup(props, { slots }) {
    const state = useLoadState(
      () => props.loading,
      () => props.hasData,
      () => props.failed
    )
    const isFaded = computed(() => state.value === 'reloading' || (props.busy && props.hasData))
    return () => {
      if (state.value === 'placeholder') return slots.placeholder?.() ?? h(PlaceholderCard)
      if (state.value === 'failed') return undefined
      if (state.value === 'empty' && slots.empty) return slots.empty()
      // Always passed, also when off: a slot's compiled elements diff only their own
      // dynamic attributes, so the fade would otherwise stay after it ends.
      const faded = isFaded.value
      return withProps(slots.default(), {
        class: faded ? 'reloading' : undefined,
        inert: faded || undefined,
        'aria-busy': faded ? 'true' : undefined,
      })
    }
  },
})
</script>
