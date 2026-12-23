import {
  computed,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  toRaw,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from 'vue'
import { useRoute } from 'vue-router'
import type { ActionSlice } from '@/store/slices'
import { addFailureViewer } from '../actionFailures'

/** An `actionSlice`, as far as showing its error needs it. */
export type FailingAction = Pick<ActionSlice<never[]>, 'calls' | 'error'>

/**
 * Why an action failed, for a component that shows it. While the component is
 * mounted, the failure is not notified as well, so it must render `error`; if it
 * does not always, `isShown` says whether it does.
 *
 * The slice outlives the page. Only the calls started since the component is
 * there, and since the route's path last changed, are its own: an earlier one was
 * for another page or record, and its failure is notified.
 */
export function useActionError(
  action: MaybeRefOrGetter<FailingAction>,
  isShown: MaybeRefOrGetter<boolean> = true
) {
  const route = useRoute()

  /** How many calls there were before those that belong here. */
  const since = shallowRef(0)
  /** Drops the error. A call that still runs then notifies its failure. */
  function dismiss() {
    since.value = toValue(action).calls
  }
  watch([() => toValue(action), () => route.path], dismiss, { immediate: true })

  const isOwn = () => toValue(action).calls > since.value
  const error = computed(() => (isOwn() ? toValue(action).error : null))

  let remove: (() => void) | undefined
  onMounted(() => {
    remove = addFailureViewer(
      (failed) => toRaw(failed) === toRaw(toValue(action)) && isOwn() && toValue(isShown)
    )
  })
  onBeforeUnmount(() => remove?.())

  return { error, dismiss }
}
