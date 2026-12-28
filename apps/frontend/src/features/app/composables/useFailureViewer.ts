import { onBeforeUnmount, onMounted, toRaw, toValue, type MaybeRefOrGetter } from 'vue'
import { addFailureViewer } from '../actionFailures'

/**
 * For a component that shows the error that `owner` (a slice that reports its
 * failures as `action:failed`) holds: while it is mounted, those failures are not
 * notified as well. One that happens when the component is gone is.
 */
export function useFailureViewer(owner: MaybeRefOrGetter<object>) {
  let remove: (() => void) | undefined
  onMounted(() => {
    remove = addFailureViewer((failed) => toRaw(failed) === toRaw(toValue(owner)))
  })
  onBeforeUnmount(() => remove?.())
}
