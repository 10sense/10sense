<script setup lang="ts">
/** Full-width primary action, as a route link. */
defineProps<{ to: string; icon?: string }>()
</script>

<template>
  <v-btn
    :to="to"
    :prepend-icon="icon"
    color="primary"
    variant="outlined"
    size="small"
    block
    class="mb-3"
  >
    <slot />
  </v-btn>
</template>
