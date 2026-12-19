<script setup lang="ts">
/** The buttons of the IPsec tabs that set it up: the service’s switch. */
import EnableSwitch from '../../components/EnableSwitch.vue'
import { useIpsecServiceStore } from '../stores/service'

const service = useIpsecServiceStore()
</script>

<template>
  <EnableSwitch
    id="ipsec-enabled"
    :slice="service.enabled"
    :label="$t('vpn.service.enable_ipsec')"
  />
</template>
