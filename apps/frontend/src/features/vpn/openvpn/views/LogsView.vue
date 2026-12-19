<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** OpenVPN's log file (upstream's Log File, core/openvpn). */
</script>

<template>
  <TabPage>
    <LogViewer service="openvpn" />
  </TabPage>
</template>
