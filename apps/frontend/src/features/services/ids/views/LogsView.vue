<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'

/** Suricata's log file (upstream's Log File, core/suricata). */
</script>

<template>
  <ServicePage page="ids">
    <LogViewer service="suricata" />
  </ServicePage>
</template>
