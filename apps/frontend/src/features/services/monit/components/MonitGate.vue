<script setup lang="ts">
import { onMounted } from 'vue'
import Notice from '@/features/app/components/Notice.vue'
import { servicesPaths } from '../../paths'
import { useMonitSettingsStore } from '../stores/settings'

/** Says when Monit is turned off. The tab shows all the same. */
const settings = useMonitSettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <Notice
    v-if="settings.enabled === false"
    variant="warning"
  >
    {{ $t('services.monit.gate.disabled') }}
    <router-link :to="servicesPaths.monitSettings">{{
      $t('services.monit.gate.settings')
    }}</router-link>
  </Notice>
</template>
