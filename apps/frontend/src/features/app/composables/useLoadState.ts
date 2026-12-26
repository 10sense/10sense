import { computed, toValue, type MaybeRefOrGetter } from 'vue'

/**
 * How a widget shows its data: placeholders until it has any, dimmed while it
 * loads again, as it is, its empty state, or nothing when the load failed
 * (what reports the failure says why, e.g. `TabPage`). Data from before a
 * load that failed is not shown: it may no longer be true.
 */
export type LoadState = 'placeholder' | 'reloading' | 'ready' | 'empty' | 'failed'

/**
 * A load that failed stays failed while the next attempt runs, where the
 * caller keeps the error until the answer (as the slices do): a tab that is
 * polled does not flicker, and Retry shows that it is busy.
 */
export const loadState = (loading: boolean, hasData: boolean, failed = false): LoadState =>
  failed
    ? 'failed'
    : hasData
      ? loading
        ? 'reloading'
        : 'ready'
      : loading
        ? 'placeholder'
        : 'empty'

/** The `LoadState` of a widget, kept up to date. */
export const useLoadState = (
  loading: MaybeRefOrGetter<boolean | undefined>,
  hasData: MaybeRefOrGetter<boolean>,
  failed: MaybeRefOrGetter<boolean | undefined>
) =>
  computed(() => loadState(toValue(loading) ?? false, toValue(hasData), toValue(failed) ?? false))
