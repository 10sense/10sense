<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'

/** The relays' log file (upstream's Log File, core/dhcrelay). */
</script>

<template>
  <ServicePage page="dhcpRelay">
    <LogViewer service="dhcrelay" />
  </ServicePage>
</template>
