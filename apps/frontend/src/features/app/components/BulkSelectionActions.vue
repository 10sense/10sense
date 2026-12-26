<script setup lang="ts">
import { useDefaults } from 'vuetify'
import { mdiClose } from '@mdi/js'

/**
 * What can be done with a list's chosen rows: a bar at the bottom of the page
 * while there are any, with their number and the actions (the slot: buttons
 * with an icon over the label). A `v-footer` of the app's layout, not a
 * `v-bottom-sheet`: that is a modal dialog, and the list stays in use. The
 * buttons' look is the `BulkSelectionActions` defaults.
 */
defineProps<{ selectedCount: number }>()
const emit = defineEmits<{ clear: [] }>()
defineSlots<{ default(): unknown }>()

useDefaults()

/** The bar goes, and its button with it: the focus moves to the page's content. */
function clear() {
  document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true })
  emit('clear')
}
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
  <v-footer
    v-if="selectedCount > 0"
    app
    tag="section"
    border="t"
    class="flex-wrap ga-4 pa-4 pa-md-8"
    :aria-label="$t('app.bulk_selection.label')"
  >
    <div class="d-flex align-center ga-2">
      <span class="text-title-medium">{{
        $t('app.bulk_selection.selected', { count: selectedCount })
      }}</span>
      <v-btn
        :icon="mdiClose"
        :stacked="false"
        size="small"
        :aria-label="$t('app.bulk_selection.clear')"
        :title="$t('app.bulk_selection.clear')"
        @click="clear"
      />
    </div>
    <div class="d-flex flex-wrap ga-2 ms-auto">
      <slot />
    </div>
  </v-footer>
</template>
