import type { ComputedRef, InjectionKey } from 'vue'

/**
 * The element id of a static tab's notice, which `SettingsPage` gives to the
 * cards inside it. undefined on a tab with an API.
 */
export const tabNoticeKey: InjectionKey<ComputedRef<string | undefined>> =
  Symbol('settings-tab-notice')
