<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { useUnboundServiceStore } from '../stores/service'

/** Unbound's log file (upstream's Log File, core/resolver). */
const { control } = useUnboundServiceStore()
</script>

<template>
  <ServicePage
    page="unbound"
    :control="control"
  >
    <LogViewer service="resolver" />
  </ServicePage>
</template>
