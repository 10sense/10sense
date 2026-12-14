<script setup lang="ts">
import { onMounted } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'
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
    <BLink :to="servicesPaths.monitSettings">{{ $t('services.monit.gate.settings') }}</BLink>
  </Notice>
</template>
