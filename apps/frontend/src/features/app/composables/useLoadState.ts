import { computed, toValue, type MaybeRefOrGetter } from 'vue'

/**
 * How a widget shows its data: placeholders until it has any, dimmed while it
 * loads again, as it is, or its empty state.
 */
export type LoadState = 'placeholder' | 'reloading' | 'ready' | 'empty'

export const loadState = (loading: boolean, hasData: boolean): LoadState =>
  hasData ? (loading ? 'reloading' : 'ready') : loading ? 'placeholder' : 'empty'

/** The `LoadState` of a widget, kept up to date. */
export function useLoadState(
  loading: MaybeRefOrGetter<boolean | undefined>,
  hasData: MaybeRefOrGetter<boolean>
) {
  return computed(() => loadState(toValue(loading) ?? false, toValue(hasData)))
}
