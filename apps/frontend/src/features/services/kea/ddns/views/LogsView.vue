<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../../components/ServicePage.vue'
import { useKeaServiceStore } from '../../stores/service'

/** Kea's log file (upstream's Log File, core/kea), which its daemons share: the DDNS agent's entries. */
const { control } = useKeaServiceStore()
</script>

<template>
  <ServicePage
    page="keaDdns"
    :control="control"
  >
    <LogViewer
      service="kea"
      :processes="['kea-dhcp-ddns']"
    />
  </ServicePage>
</template>
