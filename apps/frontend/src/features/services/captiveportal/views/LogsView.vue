<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'

/** The captive portal's log file (upstream's Log File, core/portalauth). */
</script>

<template>
  <ServicePage page="captivePortal">
    <LogViewer service="portalauth" />
  </ServicePage>
</template>
