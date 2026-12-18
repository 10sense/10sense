<script setup lang="ts">
import { onMounted } from 'vue'
import { servicesPaths } from '../../paths'
import { useIdsSettingsStore } from '../stores/settings'

/** Says when intrusion detection is turned off. The tab shows all the same. */
const settings = useIdsSettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <v-service-gate v-if="settings.enabled === false">
    {{ $t('services.intrusion_detection.gate.disabled') }}
    <router-link :to="servicesPaths.idsSettings">{{
      $t('services.intrusion_detection.gate.settings')
    }}</router-link>
  </v-service-gate>
</template>
