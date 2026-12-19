<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** Monit's log file (upstream's Log File, core/monit). */
</script>

<template>
  <TabPage>
    <LogViewer service="monit" />
  </TabPage>
</template>
