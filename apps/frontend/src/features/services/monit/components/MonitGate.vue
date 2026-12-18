<script setup lang="ts">
import { onMounted } from 'vue'
import { servicesPaths } from '../../paths'
import { useMonitSettingsStore } from '../stores/settings'

/** Says when Monit is turned off. The tab shows all the same. */
const settings = useMonitSettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <v-service-gate v-if="settings.enabled === false">
    {{ $t('services.monit.gate.disabled') }}
    <router-link :to="servicesPaths.monitSettings">{{
      $t('services.monit.gate.settings')
    }}</router-link>
  </v-service-gate>
</template>
