<script setup lang="ts">
/** Fields under a subheading, within a `FormCard`. */
defineProps<{ title: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <h3 class="fs-6 fw-semibold border-top pt-3 mt-2 mb-3">
    {{ title }}
  </h3>
  <slot />
</template>
