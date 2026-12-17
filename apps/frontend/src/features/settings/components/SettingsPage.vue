<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import ApiNotice from '@/features/app/components/ApiNotice.vue'
import { tabNoticeKey } from '@/features/app/components/apiNotice'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import { offerPendingChanges, type PendingApply } from '@/features/app/composables/pendingChanges'
import type { Message } from '@shared/i18n/message'
import type { SettingsPageId } from '../pages'

/**
 * A settings tab, under its page's `PageFrame` (the parent route), which has
 * the title and tabs; the tab's buttons are a view of the route
 * (`withActions`). Reports why the tab could not load, and offers the pending
 * changes of what it edits. The tab passes its store's state and loads it when
 * it is mounted.
 *
 * A form tab puts a `SettingsForm` in the default slot. A static tab (the
 * firewall has no API for it) sets `no-api`, and `save` where it has a Save
 * button, which is disabled.
 */
const props = defineProps<{
  page: SettingsPageId
  error?: Message[] | null
  /** Loads again what failed, once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
  /** The pending changes of what the tab edits. */
  apply?: PendingApply
  /** The firewall has no API for this tab: says so and disables its cards. */
  noApi?: boolean
  /** Shows a disabled Save, on a static tab. */
  save?: boolean
}>()
defineSlots<{
  default?(): unknown
}>()

const noticeId = useId()
provide(
  tabNoticeKey,
  computed(() => (props.noApi ? noticeId : undefined))
)

useLoadFailure(
  () => props.error,
  () => props.retry?.()
)

// The pending-changes sheet is the app shell's: it stays open from tab to tab.
offerPendingChanges(`settings:${props.page}`, () => props.apply)
</script>

<template>
  <div>
    <ApiNotice
      v-if="noApi"
      :id="noticeId"
      level="tab"
      class="settings-width"
    />

    <slot />
    <div
      v-if="save"
      class="settings-width d-flex justify-end mb-3"
    >
      <v-btn
        color="primary"
        variant="flat"
        disabled
        :aria-describedby="noticeId"
      >
        {{ $t('common.save') }}
      </v-btn>
    </div>
  </div>
</template>

<style scoped>
.settings-width {
  max-width: 40rem;
}
</style>
