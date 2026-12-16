<script setup lang="ts">
/**
 * A moving progress bar with a message below it, for a wait that
 * cannot be measured (a reboot, a shutdown).
 */
defineProps<{ message: string }>()
</script>

<template>
  <div class="d-flex flex-column align-stretch ga-3 py-4 text-center">
    <v-progress-linear
      indeterminate
      color="primary"
      aria-hidden="true"
    />
    <p
      class="mb-0 text-high-emphasis"
      role="status"
    >
      {{ message }}
    </p>
  </div>
</template>
