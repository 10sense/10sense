<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import ApiNotice from './ApiNotice.vue'
import { tabNoticeKey } from './apiNotice'
import { useLoadFailure } from '../composables/useLoadFailure'
import type { Message } from '@shared/i18n/message'

/**
 * A tab of a page of tabs, under its page's `PageFrame` (the parent route),
 * which has the title and tabs; the tab's buttons are a view of the route
 * (`withActions`). Reports why the tab could not load. The tab passes its
 * store's state and loads it when it is mounted.
 *
 * A form tab puts a `SettingsForm` in the default slot. A static tab (no
 * OPNsense version has an API for it yet) sets `no-api`, and `save` where it
 * has a Save button, which is disabled. A missing os-10sense plugin is not a
 * tab's concern: the app shell covers the app (PluginMissingOverlay).
 */
const props = defineProps<{
  error?: Message[] | null
  /** Loads again what failed, once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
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
</script>

<template>
  <!-- The slot stays in one place whether or not `no-api`: moving it would mount the tab again. -->
  <div>
    <v-form-column v-if="noApi">
      <ApiNotice
        :id="noticeId"
        level="tab"
      />
    </v-form-column>

    <slot />
    <v-form-column
      v-if="save"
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
    </v-form-column>
  </div>
</template>
