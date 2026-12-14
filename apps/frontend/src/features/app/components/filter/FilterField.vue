<script setup lang="ts">
/** A control of a `FilterBar`, with its label above it. */
defineProps<{ id: string; label: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <div>
    <label
      :for="id"
      class="small text-body-secondary d-block mb-1"
      >{{ label }}</label
    >
    <slot />
  </div>
</template>
