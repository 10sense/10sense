<script setup lang="ts">
/** One card of fields in the detail drawer. */
defineProps<{ legend?: string }>()
</script>

<template>
  <fieldset class="detail-section card card-body mb-3">
    <legend
      v-if="legend"
      class="fs-6 fw-semibold mb-2"
    >
      {{ legend }}
    </legend>
    <slot />
  </fieldset>
</template>
