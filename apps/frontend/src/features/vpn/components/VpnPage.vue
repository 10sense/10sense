<script setup lang="ts">
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import { useOfferPending, type PendingApply } from '@/features/app/composables/pendingChanges'
import type { Message } from '@shared/i18n/message'
import type { VpnPageId } from '../pages'

/**
 * A VPN tab, under its page's `PageFrame` (the parent route), which has the
 * title and tabs; the buttons are a view of the route (`withActions`). Reports why
 * the tab could not load, and offers the protocol's pending changes.
 */
const props = defineProps<{
  page: VpnPageId
  error?: Message[] | null
  /** Loads again what failed, once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
  /** The protocol's pending changes. */
  apply?: PendingApply
}>()
defineSlots<{
  default(): unknown
}>()

useLoadFailure(
  () => props.error,
  () => props.retry?.()
)

useOfferPending(() => props.apply)
</script>

<template>
  <div>
    <slot />
  </div>
</template>
