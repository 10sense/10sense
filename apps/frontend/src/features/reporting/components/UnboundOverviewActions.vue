<script setup lang="ts">
/** The buttons of the Unbound overview tab: read its charts and totals again. */
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import { useUnboundOverviewStore } from '../stores/unboundOverview'

const store = useUnboundOverviewStore()
</script>

<template>
  <RefreshButton
    v-if="store.isOn"
    :loading="store.isOverviewLoading"
    @click="store.loadOverview()"
  />
</template>
