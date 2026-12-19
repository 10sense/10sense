<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** The routing log file (upstream's Routing: Log File, core/routing). */
</script>

<template>
  <TabPage>
    <LogViewer service="routing" />
  </TabPage>
</template>
