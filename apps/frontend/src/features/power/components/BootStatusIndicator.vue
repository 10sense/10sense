<script setup lang="ts">
import { BProgress } from 'bootstrap-vue-next'

/**
 * A full, animated progress bar with a message below it, for a wait that
 * cannot be measured (a reboot, a shutdown).
 */
defineProps<{ message: string }>()
</script>

<template>
  <div class="d-flex flex-column align-stretch ga-3 py-4 text-center">
    <BProgress
      class="boot-progress"
      :value="100"
      variant="primary"
      striped
      animated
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
