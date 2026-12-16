<script setup lang="ts">
import { mdiPlus } from '@mdi/js'

/** "Create new …" link under a list. The slot is the visible label. */
defineProps<{ to: string }>()
</script>

<template>
  <v-btn
    :to="to"
    :prepend-icon="mdiPlus"
    color="primary"
    variant="outlined"
    size="small"
    class="mt-3"
  >
    <slot />
  </v-btn>
</template>
