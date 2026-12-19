<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import TabPage from '@/features/app/components/TabPage.vue'

/** Kea's log file (upstream's Log File, core/kea), which DHCPv4 and DHCPv6 share: its DHCPv6 entries. */
</script>

<template>
  <TabPage>
    <LogViewer
      service="kea"
      :processes="['kea-dhcp6']"
    />
  </TabPage>
</template>
