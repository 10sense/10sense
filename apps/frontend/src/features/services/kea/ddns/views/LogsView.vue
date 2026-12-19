<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** Kea's log file (upstream's Log File, core/kea), which its daemons share: the DDNS agent's entries. */
</script>

<template>
  <TabPage>
    <LogViewer
      service="kea"
      :processes="['kea-dhcp-ddns']"
    />
  </TabPage>
</template>
