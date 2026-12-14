<script setup lang="ts">
import { onMounted } from 'vue'
import { BLink } from 'bootstrap-vue-next'
import Notice from '@/features/settings/components/common/Notice.vue'
import { servicesPaths } from '../../paths'
import { useDnsmasqSettingsStore } from '../stores/settings'

/** Says when Dnsmasq is turned off. The tab shows all the same. */
const settings = useDnsmasqSettingsStore()
onMounted(() => {
  if (!settings.form.saved) void settings.form.load()
})
</script>

<template>
  <Notice
    v-if="settings.enabled === false"
    variant="warning"
  >
    {{ $t('services.dnsmasq.gate.disabled') }}
    <BLink :to="servicesPaths.dnsmasqSettings">{{ $t('services.dnsmasq.gate.settings') }}</BLink>
  </Notice>
</template>
