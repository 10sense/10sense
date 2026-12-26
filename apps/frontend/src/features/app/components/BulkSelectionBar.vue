<script setup lang="ts">
import { useTemplateRef, type ComponentPublicInstance } from 'vue'
import { mdiClose } from '@mdi/js'
import { useBarFocus } from '../composables/useBarFocus'
import { useRevealAboveBar } from '../composables/useRevealAboveBar'

/**
 * The bar of `BulkSelectionActions`, there only while rows are chosen. A
 * `v-footer` of the app's layout, not a `v-bottom-sheet`: that is a modal
 * dialog, and the list stays in use.
 */
defineProps<{ selectedCount: number }>()
const emit = defineEmits<{ clear: [] }>()
defineSlots<{ default(): unknown }>()

const bar = useTemplateRef<ComponentPublicInstance>('bar')
useBarFocus(bar)
useRevealAboveBar(bar)

// The layout's inline `transform` (always 0 for a footer) would override the slide
// transition's, which is in a class. Vuetify has no prop to leave it out.
const noTransform = { transform: undefined }
</script>

<template>
  <v-footer
    ref="bar"
    app
    tabindex="-1"
    tag="section"
    border="t"
    class="flex-wrap ga-4 pa-4 pa-md-8"
    :style="noTransform"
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
        @click="emit('clear')"
      />
    </div>
    <div class="d-flex flex-wrap ga-2 ms-auto">
      <slot />
    </div>
  </v-footer>
</template>
