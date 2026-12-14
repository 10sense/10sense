<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import RoutingPage from '../components/RoutingPage.vue'

/** The routing log file (upstream's Routing: Log File, core/routing). */
</script>

<template>
  <RoutingPage page="routes">
    <LogViewer service="routing" />
  </RoutingPage>
</template>
