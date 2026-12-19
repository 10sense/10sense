<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** IPsec's log file (upstream's Log File, core/ipsec). */
</script>

<template>
  <TabPage>
    <LogViewer service="ipsec" />
  </TabPage>
</template>
