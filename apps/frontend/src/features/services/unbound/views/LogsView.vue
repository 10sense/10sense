<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import ServicePage from '../../components/ServicePage.vue'

/** Unbound's log file (upstream's Log File, core/resolver). */
</script>

<template>
  <ServicePage page="unbound">
    <LogViewer service="resolver" />
  </ServicePage>
</template>
