<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../../components/ServicePage.vue'

/** Kea's log file (upstream's Log File, core/kea), which DHCPv4 and DHCPv6 share: its DHCPv4 entries. */
</script>

<template>
  <ServicePage page="keaDhcpv4">
    <LogViewer
      service="kea"
      :processes="['kea-dhcp4']"
    />
  </ServicePage>
</template>
