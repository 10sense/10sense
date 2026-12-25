<script setup lang="ts">
import { computed, provide, reactive, useId } from 'vue'
import ApiNotice from './ApiNotice.vue'
import LoadError from './LoadError.vue'
import SampleNotice from './SampleNotice.vue'
import { tabLoadErrorKey, tabLoadFailedKey, tabNoticeKey, tabSampleKey } from './apiNotice'
import type { Message } from '@shared/i18n/message'

/**
 * A tab of a page of tabs, under its page's `PageFrame` (the parent route),
 * which has the title and tabs; the tab's buttons are a view of the route
 * (`withActions`). Says why the tab could not load, with a Retry button: above
 * the tab's content, unless something inside says so in place of its own
 * content, as a list does in place of its table (`tabLoadErrorKey`). What the
 * tab shows then leaves out the data it could not load (`tabLoadFailedKey`).
 * The tab passes its store's state and loads it when it is mounted.
 *
 * A form tab puts a `SettingsForm` in the default slot. A static tab (no
 * OPNsense version has an API for it yet) sets `no-api`, and `save` where it
 * has a Save button, which is disabled. A tab ahead of its API, whose store reads
 * samples in the API's shape, sets `sample`: it says so, and its form can be tried
 * but not saved (a drawer over it says so itself, `SampleNotice`). A missing os-10sense plugin is not a
 * tab's concern: the app shell covers the app (PluginMissingOverlay).
 */
const props = defineProps<{
  error?: Message[] | null
  /** Loads again what failed: on Retry, and once the firewall answers after an outage. */
  retry?: () => Promise<unknown>
  /** The firewall has no API for this tab: says so and disables its cards. */
  noApi?: boolean
  /** Shows samples until OPNsense has the API: says so and disables its form's Save. */
  sample?: boolean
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
provide(
  tabSampleKey,
  computed(() => props.sample)
)
provide(
  tabLoadFailedKey,
  computed(() => !!props.error)
)
const claimed = reactive(new Set<symbol>())
provide(tabLoadErrorKey, {
  error: computed(() => props.error ?? null),
  retry: computed(() => props.retry),
  claimed,
})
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
    <SampleNotice v-if="sample" />
    <v-form-column>
      <LoadError
        v-if="claimed.size === 0"
        :error="error"
        :retry="retry"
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
