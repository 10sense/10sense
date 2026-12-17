<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../../components/ServicePage.vue'

/** Kea's log file (upstream's Log File, core/kea), which DHCPv4 and DHCPv6 share: its DHCPv6 entries. */
</script>

<template>
  <ServicePage page="keaDhcpv6">
    <LogViewer
      service="kea"
      :processes="['kea-dhcp6']"
    />
  </ServicePage>
</template>
