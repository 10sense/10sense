<script setup lang="ts">
import { onMounted } from 'vue'
import { servicesPaths } from '../../../paths'
import { useKeaDhcpv6SettingsStore } from '../stores/settings'

/**
 * Says when DHCPv6 is turned off, or (on the tabs of records, `records`) when
 * Kea runs on a configuration file kept by hand, which leaves the records
 * unused. The tab shows all the same.
 */
defineProps<{ records?: boolean }>()

const settings = useKeaDhcpv6SettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <v-service-gate v-if="settings.enabled === false">
    {{ $t('services.kea.dhcpv6.gate.disabled') }}
    <router-link :to="servicesPaths.keaDhcpv6Settings">{{
      $t('services.kea.dhcpv6.gate.settings')
    }}</router-link>
  </v-service-gate>
  <v-service-gate v-if="records && settings.manual">
    {{ $t('services.kea.dhcpv6.gate.manual') }}
  </v-service-gate>
</template>
