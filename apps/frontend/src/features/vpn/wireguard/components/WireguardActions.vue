<script setup lang="ts">
/** The buttons of the WireGuard tabs that list instances and peers: the service's switch. */
import EnableSwitch from '../../components/EnableSwitch.vue'
import { useWireguardServiceStore } from '../stores/service'

const service = useWireguardServiceStore()
</script>

<template>
  <EnableSwitch
    id="wireguard-enabled"
    :slice="service.enabled"
    :label="$t('vpn.service.enable_wireguard')"
  />
</template>
