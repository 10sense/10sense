<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import VpnPage from '../../components/VpnPage.vue'

/** IPsec's log file (upstream's Log File, core/ipsec). */
</script>

<template>
  <VpnPage page="ipsec">
    <LogViewer service="ipsec" />
  </VpnPage>
</template>
