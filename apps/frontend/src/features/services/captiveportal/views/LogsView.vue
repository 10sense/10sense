<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'
import { useCaptivePortalServiceStore } from '../stores/service'

/** The captive portal's log file (upstream's Log File, core/portalauth). */
const { control } = useCaptivePortalServiceStore()
</script>

<template>
  <ServicePage
    page="captivePortal"
    :control="control"
  >
    <LogViewer service="portalauth" />
  </ServicePage>
</template>
