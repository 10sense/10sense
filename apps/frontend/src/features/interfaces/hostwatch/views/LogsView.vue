<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** Hostwatch's log file (upstream's Log File, core/hostwatch). */
</script>

<template>
  <TabPage>
    <LogViewer service="hostwatch" />
  </TabPage>
</template>
