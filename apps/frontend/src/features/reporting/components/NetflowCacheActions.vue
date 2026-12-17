<script setup lang="ts">
/** The buttons of the NetFlow cache tab: reload the cache. */
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import { useNetflowCacheStore } from '../stores/netflowCache'

const store = useNetflowCacheStore()
</script>

<template>
  <RefreshButton
    :loading="store.list.loading"
    @click="store.list.load()"
  />
</template>
