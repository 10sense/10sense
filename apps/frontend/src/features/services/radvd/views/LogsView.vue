<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'

/**
 * radvd's messages: it has no log file of its own and logs to the system log
 * (core/system), so the viewer keeps its entries only.
 */
</script>

<template>
  <ServicePage page="routerAdvertisements">
    <LogViewer
      service="system"
      :processes="['radvd']"
    />
  </ServicePage>
</template>
