<script setup lang="ts">
import { onMounted } from 'vue'
import { servicesPaths } from '../../paths'
import { useDnsmasqSettingsStore } from '../stores/settings'

/** Says when Dnsmasq is turned off. The tab shows all the same. */
const settings = useDnsmasqSettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <v-service-gate v-if="settings.enabled === false">
    {{ $t('services.dnsmasq.gate.disabled') }}
    <router-link :to="servicesPaths.dnsmasqSettings">{{
      $t('services.dnsmasq.gate.settings')
    }}</router-link>
  </v-service-gate>
</template>
