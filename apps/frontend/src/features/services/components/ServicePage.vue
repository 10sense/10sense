<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import ApiNotice from '@/features/app/components/ApiNotice.vue'
import { tabNoticeKey } from '@/features/app/components/apiNotice'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import type { Message } from '@shared/i18n/message'
import type { ServicePageId } from '../pages'

/**
 * A tab of a service, under its page's `PageFrame` (the parent route), which
 * has the title and tabs; the service's controls and the pending-changes button
 * are a view of the route (`withActions`). Reports why the tab could not load.
 *
 * A tab that the os-10sense plugin serves sets `no-api` (and `save` for its
 * disabled Save) while the firewall lacks the plugin, as `SettingsPage` does.
 */
const props = defineProps<{
  page: ServicePageId
  error?: Message[] | null
  /** Loads again what failed, once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
  /** The firewall has no API for this tab: says so and disables its cards. */
  noApi?: boolean
  /** Shows a disabled Save, with `no-api`. */
  save?: boolean
}>()
defineSlots<{
  default(): unknown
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
</script>

<template>
  <!-- One place for the slot whether or not `no-api`: moving it would mount the tab again. -->
  <v-sheet
    :max-width="noApi ? '40rem' : undefined"
    color="transparent"
  >
    <ApiNotice
      v-if="noApi"
      :id="noticeId"
      level="tab"
    />
    <slot />
    <div
      v-if="noApi && save"
      class="d-flex justify-end mb-3"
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
  </v-sheet>
</template>
