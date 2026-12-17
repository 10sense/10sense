<script setup lang="ts">
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import { offerPendingChanges, type PendingApply } from '@/features/app/composables/pendingChanges'
import type { Message } from '@shared/i18n/message'
import type { TabbedPageId } from '../pages'

/**
 * A tab of a page of tabs (virtual devices, tunnels, virtual IPs, hostwatch,
 * and neighbors without tabs), under its page's `PageFrame` (the parent route),
 * which has the title and tabs; the service's controls are a view of the route
 * (`withActions`). Reports why the tab could not load, and offers the pending
 * changes of its records.
 */
const props = defineProps<{
  page: TabbedPageId
  error?: Message[] | null
  /** Loads again what failed, once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
  apply?: PendingApply
}>()
defineSlots<{ default(): unknown }>()

useLoadFailure(
  () => props.error,
  () => props.retry?.()
)

// The pending-changes sheet is the app shell's: it stays open from tab to tab.
offerPendingChanges(`interfaces:${props.page}`, () => props.apply)
</script>

<template>
  <div>
    <slot />
  </div>
</template>
