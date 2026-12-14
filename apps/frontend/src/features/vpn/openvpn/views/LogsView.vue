<script setup lang="ts">
import LogViewer from '@/features/app/components/log/LogViewer.vue'
import VpnPage from '../../components/VpnPage.vue'

/** OpenVPN's log file (upstream's Log File, core/openvpn). */
</script>

<template>
  <VpnPage page="openvpn">
    <LogViewer service="openvpn" />
  </VpnPage>
</template>
