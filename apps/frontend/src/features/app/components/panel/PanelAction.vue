<script setup lang="ts">
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'

/** Full-width primary action, as a route link. */
defineProps<{ to: string; icon?: IconDefinition }>()
</script>

<template>
  <RouterLink
    :to="to"
    class="btn btn-sm btn-outline-primary w-100 mb-3"
  >
    <FontAwesomeIcon
      v-if="icon"
      :icon="icon"
      class="me-2"
      aria-hidden="true"
    />
    <slot />
  </RouterLink>
</template>
