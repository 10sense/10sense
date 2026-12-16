<script setup lang="ts">
/** A control of a `FilterBar`, with its label above it. */
defineProps<{ id: string; label: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <div class="filter-field">
    <label
      :for="id"
      class="text-body-small text-medium-emphasis d-block mb-1"
      >{{ label }}</label
    >
    <slot />
  </div>
</template>

<style scoped>
/* A text field has no width of its own and a flex row shrinks it to its label. */
.filter-field {
  min-width: 10rem;
}
</style>
