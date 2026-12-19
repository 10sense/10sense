<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** The gateway log file (upstream's Gateways: Log File, core/gateways). */
</script>

<template>
  <TabPage>
    <LogViewer service="gateways" />
  </TabPage>
</template>
