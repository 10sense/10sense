<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** The relays' log file (upstream's Log File, core/dhcrelay). */
</script>

<template>
  <TabPage>
    <LogViewer service="dhcrelay" />
  </TabPage>
</template>
