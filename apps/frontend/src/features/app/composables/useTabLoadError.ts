import { computed, inject, provide, reactive, watchEffect } from 'vue'
import type { Message } from '@shared/i18n/message'
import { tabLoadErrorKey, tabLoadFailedKey } from '../components/apiNotice'

/**
 * Gives what is inside the caller why its load failed (`error`, null when it
 * did not) and how to load again: a tab, a list's frame, or a page with
 * several lists. What is inside leaves out the data that did not load
 * (`useLoadFailed`), and says why in its place where it can
 * (`useTabLoadError`). The caller says so itself, e.g. above its content, only
 * while not `isClaimed`.
 */
export function provideLoadError(
  error: () => Message[] | null | undefined,
  retry: () => (() => unknown) | undefined
) {
  const claimed = reactive(new Set<symbol>())
  provide(tabLoadErrorKey, {
    error: computed(() => error() ?? null),
    retry: computed(retry),
    claimed,
  })
  provide(
    tabLoadFailedKey,
    computed(() => !!error())
  )
  return { isClaimed: computed(() => claimed.size > 0) }
}

/**
 * Why the load failed and how to load again, for a component that says so in
 * place of its own content while `shows`, as a table does: the error of the
 * nearest `provideLoadError`, which then leaves its own notice out. Said once:
 * of several components that would show it, e.g. two tables of one tab, the
 * first has the error and the others null. Null also without a provider: the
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
  const isFirst = computed(() => scope?.claimed.values().next().value === claim)
  return {
    error: computed(() => (isFirst.value ? (scope?.error.value ?? null) : null)),
    retry: computed(() => scope?.retry.value),
  }
}
