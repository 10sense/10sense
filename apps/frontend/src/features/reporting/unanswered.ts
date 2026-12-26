import { toValue, type MaybeRefOrGetter } from 'vue'

/**
 * For the charts and numbers of a tab with several sources, whether to show
 * nothing instead of "no data" (`failed`): the source's own load failed, or it
 * had not answered when another one of the tab's did (`tabError`).
 */
export const unansweredIn =
  (tabError: MaybeRefOrGetter<unknown>) => (source: { data: unknown; error: unknown }) =>
    !!source.error || (!!toValue(tabError) && source.data == null)
