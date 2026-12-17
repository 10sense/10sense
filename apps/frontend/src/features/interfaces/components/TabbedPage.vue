<script setup lang="ts">
import { inject } from 'vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { keepFocus } from '@/features/app/composables/keepFocus'
import { pageFrameKey } from '@/features/app/composables/pageFrame'
import { offerPendingChanges, type PendingApply } from '@/features/app/composables/pendingChanges'
import { useMessage } from '@/lib/useMessage'
import type { Message } from '@shared/i18n/message'
import type { TabbedPageId } from '../pages'

/**
 * A tab of a page of tabs (virtual devices, tunnels, virtual IPs, hostwatch,
 * and neighbors without tabs), under its page's `PageFrame` (the parent route),
 * which has the title and tabs; the service's controls are a view of the route
 * (`withActions`). Shows why the tab could not load, and offers the pending
 * changes of its records.
 */
const props = defineProps<{
  page: TabbedPageId
  error?: Message[] | null
  /** Loads again what failed. */
  retry?: () => Promise<unknown>
  apply?: PendingApply
}>()
defineSlots<{ default(): unknown }>()

const { render } = useMessage()

const frame = inject(pageFrameKey, null)
function onRetry() {
  // The Retry button goes with the error.
  void keepFocus(
    async () => void (await props.retry?.()),
    () => frame?.heading()
  )
}

// The pending-changes sheet is the app shell's: it stays open from tab to tab.
offerPendingChanges(`interfaces:${props.page}`, () => props.apply)
</script>

<template>
  <div>
    <div role="alert">
      <LoadErrorAlert
        v-if="error"
        :message="render(error)"
        @retry="onRetry"
      />
    </div>
    <slot />
  </div>
</template>
