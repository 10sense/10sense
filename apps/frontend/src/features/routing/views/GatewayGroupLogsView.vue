<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/**
 * The gateway log file (core/gateways) on the groups page: upstream has no log
 * of its own for groups, whose members the gateway monitor watches.
 */
</script>

<template>
  <TabPage>
    <LogViewer service="gateways" />
  </TabPage>
</template>
