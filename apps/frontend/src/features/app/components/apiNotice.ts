import type { ComputedRef, InjectionKey } from 'vue'

/**
 * The element id of a static tab's notice, which `TabPage` gives to the
 * cards inside it. undefined on a tab with an API.
 */
export const tabNoticeKey: InjectionKey<ComputedRef<string | undefined>> =
  Symbol('settings-tab-notice')

/** Whether the tab shows samples (`TabPage`'s `sample`): its form cannot be saved. */
export const tabSampleKey: InjectionKey<ComputedRef<boolean>> = Symbol('settings-tab-sample')

/**
 * Whether the list's frame (`TableContainer`) still has no answer of the list:
 * its table without rows shows placeholders while it loads, and else nothing
 * (a first load that failed), not that there are none or no matches.
 */
export const listPendingKey: InjectionKey<ComputedRef<boolean>> = Symbol('list-pending')
