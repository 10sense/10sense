<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** The firewall's log file (upstream's Firewall › Log Files › General, core/firewall). */
</script>

<template>
  <TabPage>
    <LogViewer service="firewall" />
  </TabPage>
</template>
