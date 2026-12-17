<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'

/** Dnsmasq's log file (upstream's Log File, core/dnsmasq). */
</script>

<template>
  <ServicePage page="dnsmasq">
    <LogViewer service="dnsmasq" />
  </ServicePage>
</template>
