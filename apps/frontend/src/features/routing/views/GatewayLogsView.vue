<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import RoutingPage from '../components/RoutingPage.vue'

/** The gateway log file (upstream's Gateways: Log File, core/gateways). */
</script>

<template>
  <RoutingPage page="gateways">
    <LogViewer service="gateways" />
  </RoutingPage>
</template>
