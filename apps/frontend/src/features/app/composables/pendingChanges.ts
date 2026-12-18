import type { ApplySlice } from '@/store/slices'

/**
 * Temporary: pages still pass their apply slice, but what a page applies is
 * declared in its definition now (see `features/app/reconfigure`). Removed
 * with the `apply` props.
 */
export type PendingApply = ApplySlice

export function usePendingSection() {}

export function useOfferPending(apply: () => PendingApply | undefined) {
  void apply
}
