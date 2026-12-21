<script setup lang="ts">
import CaptureForm from './CaptureForm.vue'
import CaptureJob from './CaptureJob.vue'

/** The drawer: the form of a new job (`create`), or a job and its packets (`edit/:id`). */
defineProps<{ id?: string }>()
</script>

<template>
  <CaptureJob
    v-if="id"
    :id="id"
  />
  <CaptureForm v-else />
</template>
