<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** Dnsmasq's log file (upstream's Log File, core/dnsmasq). */
</script>

<template>
  <TabPage>
    <LogViewer service="dnsmasq" />
  </TabPage>
</template>
