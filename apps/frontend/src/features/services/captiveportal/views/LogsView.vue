<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** The captive portal's log file (upstream's Log File, core/portalauth). */
</script>

<template>
  <TabPage>
    <LogViewer service="portalauth" />
  </TabPage>
</template>
