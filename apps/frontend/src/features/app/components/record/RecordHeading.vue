<script setup lang="ts">
import CopyableLabel from '../CopyableLabel.vue'

/** The saved record's name, at the top of its form; it copies to the clipboard. */
defineProps<{ name: string }>()
</script>

<template>
  <h2 class="text-title-large font-weight-semibold text-break mb-3">
    <CopyableLabel>{{ name }}</CopyableLabel>
  </h2>
</template>
