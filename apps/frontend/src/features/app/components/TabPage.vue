<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import ApiNotice from './ApiNotice.vue'
import DeniedNotice from './DeniedNotice.vue'
import SampleNotice from './SampleNotice.vue'
import { tabNoticeKey, tabSampleKey } from './apiNotice'
import { isList, useLoadFailure, type LoadErrors } from '../composables/useLoadFailure'
import { isRefusal } from '@/lib/apiErrors'

/**
 * A tab of a page of tabs, under its page's `PageFrame` (the parent route),
 * which has the title and tabs; the tab's buttons are a view of the route
 * (`withActions`). Reports why the tab could not load: a missing privilege in a
 * notice above its content, anything else in a toast (`useLoadFailure`). The tab
 * passes its store's state and loads it when it is mounted.
 *
 * A tab with several sources passes a list with the error of each. It has no
 * notice above it: each source's refusal shows where its data would be, by
 * giving its `denied` to the frame, chart or drawer, or with a `DeniedNotice`.
 *
 * A form tab puts a `SettingsForm` in the default slot. A static tab (no
 * OPNsense version has an API for it yet) sets `no-api`, and `save` where it
 * has a Save button, which is disabled. A tab ahead of its API, whose store reads
 * samples in the API's shape, sets `sample`: it says so, and its form can be tried
 * but not saved (a drawer over it says so itself, `SampleNotice`). A missing os-10sense plugin is not a
 * tab's concern: the app shell covers the app (PluginMissingOverlay).
 */
const props = defineProps<{
  /** Why the tab's source could not load; with several sources, a list with each one's. */
  error?: LoadErrors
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
useLoadFailure(() => props.error)
/** The refusal of a tab's only source. */
const refusal = computed(() => {
  const { error } = props
  return !isList(error) && isRefusal(error) ? error : null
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
    <v-form-column v-if="refusal">
      <DeniedNotice :error="refusal" />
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
