<script setup lang="ts">
import CopyableLabel from '../CopyableLabel.vue'

/** The saved record's name, at the top of its form; it copies to the clipboard. */
defineProps<{ name: string }>()
defineSlots<{ headerControl?(): unknown }>()
</script>

<template>
  <div class="d-flex w-100 align-center justify-space-between mb-3">
    <h3 class="text-break flex-grow-1 text-title-medium mt-0 mb-0">
      <CopyableLabel v-if="name">{{ name }}</CopyableLabel>
    </h3>
    <div class="flex-grow-0 flex-shrink-0">
      <slot name="headerControl" />
    </div>
  </div>
</template>
