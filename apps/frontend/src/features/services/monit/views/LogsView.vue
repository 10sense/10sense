<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { useMonitServiceStore } from '../stores/service'

/** Monit's log file (upstream's Log File, core/monit). */
const { control } = useMonitServiceStore()
</script>

<template>
  <ServicePage
    page="monit"
    :control="control"
  >
    <LogViewer service="monit" />
  </ServicePage>
</template>
