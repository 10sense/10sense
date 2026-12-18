<script setup lang="ts">
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import type { Message } from '@shared/i18n/message'
import type { TabbedPageId } from '../pages'

/**
 * A tab of a page of tabs (virtual devices, tunnels, virtual IPs, hostwatch,
 * and neighbors without tabs), under its page's `PageFrame` (the parent route),
 * which has the title and tabs; the service's controls are a view of the route
 * (`withActions`). Reports why the tab could not load.
 */
const props = defineProps<{
  page: TabbedPageId
  error?: Message[] | null
  /** Loads again what failed, once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
}>()
defineSlots<{ default(): unknown }>()

useLoadFailure(
  () => props.error,
  () => props.retry?.()
)
</script>

<template>
  <div>
    <slot />
  </div>
</template>
