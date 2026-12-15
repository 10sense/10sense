<script setup lang="ts">
/** Full-width primary action, as a route link. */
defineProps<{ to: string; icon?: string }>()
</script>

<template>
  <RouterLink
    :to="to"
    class="btn btn-sm btn-outline-primary w-100 mb-3"
  >
    <v-icon
      v-if="icon"
      :icon="icon"
      class="me-2"
      aria-hidden="true"
    />
    <slot />
  </RouterLink>
</template>
