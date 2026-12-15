<script setup lang="ts">
import { mdiPlus } from '@mdi/js'

/** "Create new …" link under a list. The slot is the visible label. */
defineProps<{ to: string }>()
</script>

<template>
  <RouterLink
    :to="to"
    class="btn btn-sm btn-outline-primary mt-3"
  >
    <v-icon
      :icon="mdiPlus"
      class="me-2"
      aria-hidden="true"
    />
    <slot />
  </RouterLink>
</template>
