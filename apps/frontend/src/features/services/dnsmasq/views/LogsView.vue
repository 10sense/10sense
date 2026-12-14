<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { useDnsmasqServiceStore } from '../stores/service'

/** Dnsmasq's log file (upstream's Log File, core/dnsmasq). */
const { control } = useDnsmasqServiceStore()
</script>

<template>
  <ServicePage
    page="dnsmasq"
    :control="control"
  >
    <LogViewer service="dnsmasq" />
  </ServicePage>
</template>
