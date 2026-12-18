import { inject, onScopeDispose, provide, watch, type InjectionKey } from 'vue'
import {
  usePendingChangesStore,
  type PendingApply,
  type PendingSection,
} from '@/features/app/stores/pendingChangesStore'

export type { PendingApply }

const sectionKey: InjectionKey<PendingSection> = Symbol('pendingSection')

/** A section of the caller's own, on screen as long as the caller is. */
function useOwnSection(): PendingSection {
  const store = usePendingChangesStore()
  const section = store.open()
  onScopeDispose(() => store.close(section))
  return section
}

/**
 * For the frame of a page of tabs: the tabs offer their apply slices to it, so
 * that the button keeps what it shows from tab to tab.
 */
export function usePendingSection() {
  provide(sectionKey, useOwnSection())
}

/**
 * Offers the apply slice of a tab, if it has one, to its page's frame; a page
 * without a frame is a section by itself.
 */
export function useOfferPending(apply: () => PendingApply | undefined) {
  const store = usePendingChangesStore()
  const section = inject(sectionKey, null) ?? useOwnSection()
  section.shown.value = apply
  watch(apply, (slice) => slice && store.offer(section, slice), { immediate: true })
  onScopeDispose(() => {
    // Unless the tab that comes in has taken its place already.
    if (section.shown.value === apply) section.shown.value = null
  })
}
