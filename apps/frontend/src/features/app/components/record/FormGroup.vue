<script setup lang="ts">
/** Fields under a subheading, within a `SectionCard`. */
defineProps<{ title: string }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <h3 class="text-body-large font-weight-semibold border-t pt-3 mt-2 mb-3">
    {{ title }}
  </h3>
  <slot />
</template>
