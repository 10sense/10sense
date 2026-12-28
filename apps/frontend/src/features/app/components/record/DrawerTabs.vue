<script setup lang="ts">
import { ref, watch } from 'vue'
import { mdiAlertCircle } from '@mdi/js'

/**
 * The cards of a drawer on tabs: one slot per tab, named by the tab's id. A
 * field's message shows at the field, so one on a tab that is not shown waits
 * until that tab is opened; the tabs in `invalid` say so, so that it is found.
 * An attempt to save while a check fails opens the tab of the field it goes to,
 * which asks for it (`field-reveal`, see `focusFirstInvalid`).
 *
 * The ARIA tabs pattern with manual activation: the arrow keys, Home and End
 * move the focus along the tabs, Enter or Space opens the focused one. Every
 * panel is rendered from the start (`eager`), so that the form has all its
 * fields; only the open one is shown. Tabs can come and go (e.g. one per
 * port chosen): when the open one goes, the first opens.
 */
const props = defineProps<{
  /** The panel of a tab has the id `<idPrefix>-tab-<tab id>`. */
  idPrefix: string
  tabs: readonly { id: string; title: string }[]
  /** The ids of the tabs with a field to correct. */
  invalid?: readonly string[]
}>()
defineSlots<Record<string, () => unknown>>()

/** The id of the open tab; the first at first. */
const open = ref(props.tabs[0]?.id)
watch(
  () => props.tabs.map((tab) => tab.id),
  (ids) => {
    if (open.value === undefined || !ids.includes(open.value)) open.value = ids[0]
  }
)
const panelId = (tab: string) => `${props.idPrefix}-tab-${tab}`
const tabId = (tab: string) => `${panelId(tab)}-tab`
</script>

<template>
  <v-tabs
    v-model="open"
    class="mb-3"
  >
    <v-tab
      v-for="tab in tabs"
      :id="tabId(tab.id)"
      :key="tab.id"
      :value="tab.id"
      :aria-controls="panelId(tab.id)"
    >
      {{ tab.title }}
      <template v-if="invalid?.includes(tab.id)">
        <v-icon
          :icon="mdiAlertCircle"
          class="text-error ms-1"
          aria-hidden="true"
        />
        <span class="d-sr-only">{{ $t('app.form.invalid_tab') }}</span>
      </template>
    </v-tab>
  </v-tabs>
  <v-tabs-window v-model="open">
    <v-tabs-window-item
      v-for="tab in tabs"
      :id="panelId(tab.id)"
      :key="tab.id"
      :value="tab.id"
      role="tabpanel"
      :aria-labelledby="tabId(tab.id)"
      eager
      @field-reveal="open = tab.id"
    >
      <slot :name="tab.id" />
    </v-tabs-window-item>
  </v-tabs-window>
</template>
