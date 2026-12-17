<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../../components/ServicePage.vue'

/** Kea's log file (upstream's Log File, core/kea), which its daemons share: the DDNS agent's entries. */
</script>

<template>
  <ServicePage page="keaDdns">
    <LogViewer
      service="kea"
      :processes="['kea-dhcp-ddns']"
    />
  </ServicePage>
</template>
