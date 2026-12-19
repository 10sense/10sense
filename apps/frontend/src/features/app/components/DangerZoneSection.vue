<script setup lang="ts">
import { useId } from 'vue'
import { mdiAlert } from '@mdi/js'

/**
 * Frame around destructive operations: its title, an optional description, and
 * the danger buttons. On a page it goes below the Save button, in a drawer last
 * in the body.
 */
defineProps<{
  title: string
  /** A sentence about the buttons; the `description` slot takes markup instead. */
  description?: string
}>()
defineSlots<{
  /** The danger buttons. */
  actions(): unknown
  /** Above the buttons, e.g. the `ActionError` of their action. */
  default?(): unknown
  description?(): unknown
}>()

const id = useId()
</script>

<template>
  <v-card
    class="danger-zone border-error pa-4"
    :aria-labelledby="id"
  >
    <!-- One rhythm: pa-4 inside the frame, mb-2 under the title and the description. -->
    <h2
      :id="id"
      class="d-flex align-center ga-2 text-title-medium text-error mt-0 mb-4"
    >
      <v-icon
        :icon="mdiAlert"
        color="error"
        aria-hidden="true"
      />
      {{ title }}
    </h2>
    <p
      v-if="description || $slots.description"
      class="text-medium-emphasis mt-0 mb-2"
    >
      <slot name="description">{{ description }}</slot>
    </p>
    <!-- An ActionError is here, empty (no height), before any error. -->
    <slot />
    <div class="d-flex flex-wrap ga-2">
      <slot name="actions" />
    </div>
  </v-card>
</template>

<style scoped>
/* CSS kept: Vuetify's tint (variant="tonal") colours the text too. A faint
   error tint behind the section's own text. */
.danger-zone {
  background: rgba(var(--v-theme-error), 0.06);
}
</style>
