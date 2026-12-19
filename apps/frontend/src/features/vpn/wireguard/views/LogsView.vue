<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** WireGuard's log file (upstream's Log File, core/wireguard). */
</script>

<template>
  <TabPage>
    <LogViewer service="wireguard" />
  </TabPage>
</template>
