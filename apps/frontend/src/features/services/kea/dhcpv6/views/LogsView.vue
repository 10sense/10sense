<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../../components/ServicePage.vue'
import { useKeaServiceStore } from '../../stores/service'

/** Kea's log file (upstream's Log File, core/kea), which DHCPv4 and DHCPv6 share: its DHCPv6 entries. */
const { control } = useKeaServiceStore()
</script>

<template>
  <ServicePage
    page="keaDhcpv6"
    :control="control"
  >
    <LogViewer
      service="kea"
      :processes="['kea-dhcp6']"
    />
  </ServicePage>
</template>
