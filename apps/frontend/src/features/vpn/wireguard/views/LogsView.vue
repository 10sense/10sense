<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import VpnPage from '../../components/VpnPage.vue'

/** WireGuard's log file (upstream's Log File, core/wireguard). */
</script>

<template>
  <VpnPage page="wireguard">
    <LogViewer service="wireguard" />
  </VpnPage>
</template>
