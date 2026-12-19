<script setup lang="ts">
/** One card of fields in the detail drawer. */
defineProps<{ legend?: string }>()
</script>

<template>
  <fieldset class="detail-section border rounded pa-4 mb-3">
    <!-- Floated, so that it sits in the frame, not on its border. -->
    <legend
      v-if="legend"
      class="float-left w-100 text-body-large font-weight-semibold mb-2"
    >
      {{ legend }}
    </legend>
    <slot />
  </fieldset>
</template>
