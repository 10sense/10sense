import type { ComputedRef, InjectionKey } from 'vue'

/**
 * The element id of a static tab's notice, which `TabPage` gives to the
 * cards inside it. undefined on a tab with an API.
 */
export const tabNoticeKey: InjectionKey<ComputedRef<string | undefined>> =
  Symbol('settings-tab-notice')

/** Whether the tab shows samples (`TabPage`'s `sample`): its form cannot be saved. */
export const tabSampleKey: InjectionKey<ComputedRef<boolean>> = Symbol('settings-tab-sample')
