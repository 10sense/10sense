<script setup lang="ts">
/** One card of fields in the detail drawer. */
defineProps<{ legend?: string }>()
</script>

<template>
  <fieldset class="detail-section border rounded pa-4 mb-3">
    <legend
      v-if="legend"
      class="text-body-large font-weight-semibold mb-2"
    >
      {{ legend }}
    </legend>
    <slot />
  </fieldset>
</template>
