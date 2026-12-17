<script setup lang="ts">
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import { offerPendingChanges, type PendingApply } from '@/features/app/composables/pendingChanges'
import type { Message } from '@shared/i18n/message'
import type { ServicePageId } from '../pages'

/**
 * A tab of a service, under its page's `PageFrame` (the parent route), which
 * has the title and tabs; the service's controls and the pending-changes button
 * are a view of the route (`withActions`). Reports why the tab could not load, and
 * offers the service's pending changes.
 */
const props = defineProps<{
  page: ServicePageId
  error?: Message[] | null
  /** Loads again what failed, once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
  /** The service's pending changes. */
  apply?: PendingApply
}>()
defineSlots<{
  default(): unknown
}>()

useLoadFailure(
  () => props.error,
  () => props.retry?.()
)

// The pending-changes sheet is the app shell's: it stays open from tab to tab.
offerPendingChanges(`services:${props.page}`, () => props.apply)
</script>

<template>
  <div>
    <slot />
  </div>
</template>
