<script setup lang="ts">
/** The buttons of the processes tab: reload the threads. */
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import { useProcessesStore } from '../../stores/activity/processes'

const { list } = useProcessesStore()
</script>

<template>
  <RefreshButton
    :loading="list.loading"
    @click="list.load()"
  />
</template>
