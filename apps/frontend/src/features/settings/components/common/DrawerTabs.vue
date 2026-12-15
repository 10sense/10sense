<script setup lang="ts">
import { ref } from 'vue'
import { BTab, BTabs } from 'bootstrap-vue-next'

/**
 * The cards of a drawer on tabs: one slot per tab, named by the tab's id. A
 * field's message shows at the field, so one on a tab that is not shown waits
 * until that tab is opened.
 *
 * bootstrap-vue-next 1.5.0 bugs: BTabs' arrow keys stop at the first and last
 * tab instead of wrapping around, as the ARIA tabs pattern asks, and its
 * tablist cannot be given a name.
 */
const props = defineProps<{
  /** The panel of a tab has the id `<idPrefix>-tab-<tab id>`. */
  idPrefix: string
  tabs: readonly { id: string; title: string }[]
}>()
defineSlots<Record<string, () => unknown>>()

/** The panel id of the open tab; BTabs opens the first. */
const open = ref<string>()
const panelId = (tab: string) => `${props.idPrefix}-tab-${tab}`
</script>

<template>
  <BTabs
    v-model="open"
    nav-class="mb-3"
  >
    <BTab
      v-for="tab in tabs"
      :id="panelId(tab.id)"
      :key="tab.id"
      :title="tab.title"
    >
      <slot :name="tab.id" />
    </BTab>
  </BTabs>
</template>
