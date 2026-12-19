<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** Suricata's log file (upstream's Log File, core/suricata). */
</script>

<template>
  <TabPage>
    <LogViewer service="suricata" />
  </TabPage>
</template>
