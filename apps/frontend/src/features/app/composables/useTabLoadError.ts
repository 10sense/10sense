import { inject, watchEffect } from 'vue'
import { tabLoadErrorKey } from '../components/apiNotice'

/**
 * Why the load failed and how to load again, for a component that says so in
 * place of its own content while `shows`, as a table does: the error of the
 * list's frame (`TableContainer`'s `error`), else of the tab (`TabPage`).
 * Whichever gave it then leaves its own notice out, so that the error is said
 * once, where the content would be. Without either, the error is null: the
 * component shows nothing, and its caller says why.
 */
export function useTabLoadError(shows: () => boolean) {
  const scope = inject(tabLoadErrorKey, undefined)
  const claim = Symbol()
  watchEffect((onCleanup) => {
    if (!scope || !shows() || !scope.error.value) return
    scope.claimed.add(claim)
    onCleanup(() => scope.claimed.delete(claim))
  })
  return { error: scope?.error, retry: scope?.retry }
}
