import { computed, toValue, type MaybeRefOrGetter } from 'vue'

/**
 * How a widget shows its data: placeholders while it loads its first, dimmed
 * while it loads again, as it is, its empty state, or nothing (`unknown`) when
 * no load runs and none has said whether there is any, as after a first load
 * that failed. What reports the failure says why (`useLoadFailure`). Data from
 * before a reload that failed stays.
 */
export type LoadState = 'placeholder' | 'reloading' | 'ready' | 'empty' | 'unknown'

/** `hasData` is null while no load has said so. */
export const loadState = (loading: boolean, hasData: boolean | null): LoadState =>
  hasData
    ? loading
      ? 'reloading'
      : 'ready'
    : loading
      ? 'placeholder'
      : hasData === null
        ? 'unknown'
        : 'empty'

/** The `LoadState` of a widget, kept up to date. */
export function useLoadState(
  loading: MaybeRefOrGetter<boolean | undefined>,
  hasData: MaybeRefOrGetter<boolean | null>
) {
  return computed(() => loadState(toValue(loading) ?? false, toValue(hasData)))
}
