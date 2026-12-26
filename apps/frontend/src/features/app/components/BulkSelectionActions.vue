<script setup lang="ts">
import { useDefaults } from 'vuetify'
import BulkSelectionBar from './BulkSelectionBar.vue'

/**
 * What can be done with a list's chosen rows: a bar at the bottom of the page
 * while there are any, with their number and the actions (the slot: buttons
 * with an icon over the label). The buttons' look is the `BulkSelectionActions`
 * defaults.
 */
defineProps<{ selectedCount: number }>()
const emit = defineEmits<{ clear: [] }>()
defineSlots<{ default(): unknown }>()

useDefaults()

/** The actions are over for a bar on its way out: there are no rows left for them. */
const disarm = (el: Element) => el.toggleAttribute('inert', true)
</script>

<template>
  <!-- Always there: a screen reader only announces changes of a region it knows. -->
  <span
    class="d-sr-only"
    role="status"
    >{{
      selectedCount > 0 ? $t('app.bulk_selection.selected', { count: selectedCount }) : ''
    }}</span
  >
  <v-slide-y-reverse-transition @before-leave="disarm">
    <BulkSelectionBar
      v-if="selectedCount > 0"
      :selected-count="selectedCount"
      class="bg-surface-light"
      @clear="emit('clear')"
    >
      <slot />
    </BulkSelectionBar>
  </v-slide-y-reverse-transition>
</template>
