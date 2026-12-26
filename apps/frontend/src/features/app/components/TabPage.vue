<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import ApiNotice from './ApiNotice.vue'
import type { Message } from '@shared/i18n/message'
import LoadErrorNotice from './LoadErrorNotice.vue'
import SampleNotice from './SampleNotice.vue'
import { tabNoticeKey, tabSampleKey } from './apiNotice'

/**
 * A tab of a page of tabs, under its page's `PageFrame` (the parent route),
 * which has the title and tabs; the tab's buttons are a view of the route
 * (`withActions`).
 *
 * What does not load is said where its data would be: a list's frame, a chart, a
 * form (`SettingsForm`) and a drawer each take the error of their own source. A
 * tab whose whole content is one source, with no such component, gives it that
 * source's `error`, shown in place of the content.
 *
 * A form tab puts a `SettingsForm` in the default slot. A static tab (no
 * OPNsense version has an API for it yet) sets `no-api`, and `save` where it
 * has a Save button, which is disabled. A tab ahead of its API, whose store reads
 * samples in the API's shape, sets `sample`: it says so, and its form can be tried
 * but not saved (a drawer over it says so itself, `SampleNotice`). A missing os-10sense plugin is not a
 * tab's concern: the app shell covers the app (PluginMissingOverlay).
 */
const props = defineProps<{
  /** Why the one source of the tab's whole content could not load. */
  error?: Message[] | null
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
    <LoadErrorNotice :error="error">
      <slot />
    </LoadErrorNotice>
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
