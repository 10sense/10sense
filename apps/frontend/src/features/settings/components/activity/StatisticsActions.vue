<script setup lang="ts">
/** The buttons of the memory statistics tab: reload them. */
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import { useMemoryStore } from '../../stores/activity/memory'

const { list } = useMemoryStore()
</script>

<template>
  <RefreshButton
    :loading="list.loading"
    @click="list.load()"
  />
</template>
