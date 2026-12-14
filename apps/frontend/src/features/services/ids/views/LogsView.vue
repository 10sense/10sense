<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { useIdsServiceStore } from '../stores/service'

/** Suricata's log file (upstream's Log File, core/suricata). */
const { control } = useIdsServiceStore()
</script>

<template>
  <ServicePage
    page="ids"
    :control="control"
  >
    <LogViewer service="suricata" />
  </ServicePage>
</template>
