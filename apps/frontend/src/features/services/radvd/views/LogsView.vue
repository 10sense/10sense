<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/**
 * radvd's messages: it has no log file of its own and logs to the system log
 * (core/system), so the viewer keeps its entries only.
 */
</script>

<template>
  <TabPage>
    <LogViewer
      service="system"
      :processes="['radvd']"
    />
  </TabPage>
</template>
