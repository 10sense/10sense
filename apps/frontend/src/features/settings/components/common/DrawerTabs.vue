<script setup lang="ts">
import { ref } from 'vue'
import { BTab, BTabs } from 'bootstrap-vue-next'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons'

/**
 * The cards of a drawer on tabs: one slot per tab, named by the tab's id. A
 * field's message shows at the field, so one on a tab that is not shown waits
 * until that tab is opened; the tabs in `invalid` say so, so that it is found.
 *
 * bootstrap-vue-next 1.5.0 bugs: BTabs' arrow keys stop at the first and last
 * tab instead of wrapping around, as the ARIA tabs pattern asks, and its
 * tablist cannot be given a name.
 */
const props = defineProps<{
  /** The panel of a tab has the id `<idPrefix>-tab-<tab id>`. */
  idPrefix: string
  tabs: readonly { id: string; title: string }[]
  /** The ids of the tabs with a field to correct. */
  invalid?: readonly string[]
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
    >
      <template #title>
        {{ tab.title }}
        <template v-if="invalid?.includes(tab.id)">
          <FontAwesomeIcon
            :icon="faCircleExclamation"
            class="text-danger"
            aria-hidden="true"
          />
          <span class="visually-hidden">{{ $t('app.form.invalid_tab') }}</span>
        </template>
      </template>
      <slot :name="tab.id" />
    </BTab>
  </BTabs>
</template>
