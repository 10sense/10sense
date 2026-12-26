import type { ComputedRef, InjectionKey } from 'vue'
import type { Message } from '@shared/i18n/message'

/**
 * The element id of a static tab's notice, which `TabPage` gives to the
 * cards inside it. undefined on a tab with an API.
 */
export const tabNoticeKey: InjectionKey<ComputedRef<string | undefined>> =
  Symbol('settings-tab-notice')

/** Whether the tab shows samples (`TabPage`'s `sample`): its form cannot be saved. */
export const tabSampleKey: InjectionKey<ComputedRef<boolean>> = Symbol('settings-tab-sample')

/**
 * Whether the tab's load failed (`TabPage`'s `error`). The tab says so itself,
 * above its content, so what is inside shows nothing in place of the data it
 * does not have (`useLoadFailed`).
 */
export const tabLoadFailedKey: InjectionKey<ComputedRef<boolean>> = Symbol('tab-load-failed')

/**
 * Why the load failed, and how to load again: the tab's (`TabPage`'s `error`
 * and `retry`), or under a list's frame given its own, that list's
 * (`TableContainer`). For what says so in place of its own content, as a
 * table does (`useTabLoadError`): whoever provides it leaves its own notice out
 * while something inside has `claimed` it.
 */
export const tabLoadErrorKey: InjectionKey<{
  error: ComputedRef<Message[] | null>
  retry: ComputedRef<(() => unknown) | undefined>
  /** Who shows the error inside. */
  claimed: Set<symbol>
}> = Symbol('tab-load-error')

/**
 * Whether the list's frame (`TableContainer`) still waits for the list's
 * first answer: its table then shows its placeholder rows, whether or not it
 * was told that it is loading.
 */
export const listPendingKey: InjectionKey<ComputedRef<boolean>> = Symbol('list-pending')
