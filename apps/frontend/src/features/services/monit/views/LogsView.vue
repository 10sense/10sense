<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'

/** Monit's log file (upstream's Log File, core/monit). */
</script>

<template>
  <ServicePage page="monit">
    <LogViewer service="monit" />
  </ServicePage>
</template>
